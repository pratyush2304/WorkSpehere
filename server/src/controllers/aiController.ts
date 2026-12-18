import type { NextFunction, Request, Response } from 'express';
import OpenAI from 'openai';
import { z } from 'zod';
import type { ProjectAISummaryDTO } from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';

const aiSummarySchema = z.object({
  healthStatus: z.enum(['On Track', 'At Risk', 'Behind']),
  executiveSummary: z.string().min(1),
  blockersAndOverdue: z.array(z.string()),
  recommendedNextSteps: z.array(z.string()).min(1).max(5),
});

const LLM_TIMEOUT_MS = 15_000;

function createLlmClient(): { client: OpenAI; model: string } | null {
  const customModel = process.env.AI_MODEL?.trim();

  if (process.env.OPENAI_API_KEY) {
    return {
      client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: LLM_TIMEOUT_MS }),
      model: customModel || 'gpt-4o-mini',
    };
  }

  if (process.env.GROQ_API_KEY) {
    return {
      client: new OpenAI({
        apiKey: process.env.GROQ_API_KEY,
        baseURL: 'https://api.groq.com/openai/v1',
        timeout: LLM_TIMEOUT_MS,
      }),
      model: customModel || 'openai/gpt-oss-20b',
    };
  }

  if (process.env.GEMINI_API_KEY) {
    return {
      client: new OpenAI({
        apiKey: process.env.GEMINI_API_KEY,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
        timeout: LLM_TIMEOUT_MS,
      }),
      model: customModel || 'gemini-2.5-flash',
    };
  }

  return null;
}

export async function generateProjectSummary(
  req: Request<{ projectId: string }>,
  res: Response<ProjectAISummaryDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const llm = createLlmClient();
    if (!llm) {
      res.status(503).json({
        error: 'AI provider not configured. Set OPENAI_API_KEY, GROQ_API_KEY, or GEMINI_API_KEY.',
      });
      return;
    }

    const { projectId } = req.params;
    const projectTitle = req.project!.title;

    const [tasks, activities] = await Promise.all([
      prisma.task.findMany({
        where: { projectId },
        select: {
          title: true,
          status: true,
          priority: true,
          deadline: true,
          assignee: { select: { name: true } },
        },
        orderBy: [{ status: 'asc' }, { position: 'asc' }],
      }),
      prisma.activityLog.findMany({
        where: { projectId },
        select: {
          action: true,
          createdAt: true,
          user: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const compactContext = {
      project: projectTitle,
      currentTime: new Date().toISOString(),
      tasks: tasks.map((t) => ({
        title: t.title,
        status: t.status,
        priority: t.priority,
        deadline: t.deadline ? t.deadline.toISOString() : null,
        assignee: t.assignee?.name ?? 'Unassigned',
      })),
      recentActivity: activities.map((a) => ({
        user: a.user.name,
        action: a.action,
        at: a.createdAt.toISOString(),
      })),
    };

    const completion = await llm.client.chat.completions.create({
      model: llm.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are a senior engineering project analyst. Respond ONLY with a valid JSON object matching this exact schema: {"healthStatus":"On Track"|"At Risk"|"Behind","executiveSummary":"exactly 2 concise sentences summarizing progress","blockersAndOverdue":["string"],"recommendedNextSteps":["step 1","step 2","step 3"]}.',
        },
        {
          role: 'user',
          content: JSON.stringify(compactContext),
        },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      res.status(502).json({ error: 'Empty response from AI provider' });
      return;
    }

    const parsed = aiSummarySchema.parse(JSON.parse(rawContent));

    res.status(200).json({
      healthStatus: parsed.healthStatus,
      executiveSummary: parsed.executiveSummary,
      blockersAndOverdue: parsed.blockersAndOverdue,
      recommendedNextSteps: parsed.recommendedNextSteps.slice(0, 3),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      res.status(502).json({ error: 'AI provider returned an invalid summary format' });
      return;
    }
    next(err);
  }
}
