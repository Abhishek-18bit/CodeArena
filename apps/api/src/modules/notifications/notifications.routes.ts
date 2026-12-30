import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { notificationsController } from './notifications.controller.js';

export const notificationsRouter: Router = Router();

notificationsRouter.get('/', authenticate, notificationsController.list);
notificationsRouter.patch('/:id/read', authenticate, notificationsController.markRead);
