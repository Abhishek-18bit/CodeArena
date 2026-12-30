import { Router } from 'express';
import { optionalAuthenticate } from '../../middleware/authenticate.js';
import { tracksController } from './tracks.controller.js';

export const tracksRouter: Router = Router();

tracksRouter.get('/', optionalAuthenticate, tracksController.list);
tracksRouter.get('/:slug', optionalAuthenticate, tracksController.getBySlug);
