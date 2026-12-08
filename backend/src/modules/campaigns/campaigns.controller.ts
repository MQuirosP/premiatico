import type { NextFunction, Request, Response } from 'express';
import type {
  CreateCampaignInput,
  EvaluateWinnerInput,
  UpdateCampaignInput,
} from './campaigns.schema.js';
import {
  closeCampaign,
  createCampaign,
  deleteCampaign,
  evaluateCampaignWinner,
  getAdminCampaignById,
  getPublicCampaignBySlug,
  invalidatePublicCampaignCache,
  listAdminCampaigns,
  listPublicCampaigns,
  listRecentPublicWinners,
  pauseCampaign,
  publishCampaign,
  resetCampaignWinnerEvaluation,
  updateCampaign,
} from './campaigns.service.js';

export async function listPublicCampaignsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaigns = await listPublicCampaigns();
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    res.status(200).json({ success: true, data: { campaigns } });
  } catch (error) {
    next(error);
  }
}

export async function listRecentPublicWinnersController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const winners = await listRecentPublicWinners(5);
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    res.status(200).json({ success: true, data: { winners } });
  } catch (error) {
    next(error);
  }
}

export async function getPublicCampaignBySlugController(
  req: Request<{ slug: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await getPublicCampaignBySlug(req.params.slug);
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCampaignsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaigns = await listAdminCampaigns();
    res.status(200).json({ success: true, data: { campaigns } });
  } catch (error) {
    next(error);
  }
}

export async function getAdminCampaignByIdController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await getAdminCampaignById(req.params.id);
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function createCampaignController(
  req: Request<unknown, unknown, CreateCampaignInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await createCampaign(req.body, req.admin!.id);
    res.status(201).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function updateCampaignController(
  req: Request<{ id: string }, unknown, UpdateCampaignInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await updateCampaign(req.params.id, req.body, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function publishCampaignController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await publishCampaign(req.params.id, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function pauseCampaignController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await pauseCampaign(req.params.id, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function closeCampaignController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const campaign = await closeCampaign(req.params.id, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: { campaign } });
  } catch (error) {
    next(error);
  }
}

export async function deleteCampaignController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteCampaign(req.params.id, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function evaluateCampaignWinnerController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await evaluateCampaignWinner(
      req.params.id,
      req.body as EvaluateWinnerInput,
      req.admin!.id,
    );
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: { winnerResult: result } });
  } catch (error) {
    next(error);
  }
}

export async function resetCampaignEvaluationController(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await resetCampaignWinnerEvaluation(req.params.id, req.admin!.id);
    await invalidatePublicCampaignCache();
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
