import { Request, Response, NextFunction } from 'express';
import { contactService } from './contact.service';

class ContactController {
  async submitContactQuery(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, subject, message, consentedAt } = req.body;

      // Basic validation
      if (!name || !email || !subject || !message) {
        return res.status(400).json({ 
          message: 'Missing required fields: name, email, subject, and message are required.' 
        });
      }

      // Simple email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Invalid email format' });
      }

      const contactQuery = await contactService.createContactQuery({
        name,
        email,
        subject,
        message,
        consentedAt
      });

      res.status(201).json({
        message: 'Contact query submitted successfully',
        id: contactQuery.id
      });
    } catch (error) {
      console.error('Error submitting contact query:', error);
      next(error);
    }
  }

  async getAllContactQueries(req: Request, res: Response, next: NextFunction) {
    try {
      const queries = await contactService.getAllContactQueries();
      res.json(queries);
    } catch (error) {
      console.error('Error fetching contact queries:', error);
      next(error);
    }
  }

  async getContactQueryById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const query = await contactService.getContactQueryById(id);

      if (!query) {
        return res.status(404).json({ message: 'Contact query not found' });
      }

      res.json(query);
    } catch (error) {
      console.error('Error fetching contact query:', error);
      next(error);
    }
  }

  async updateContactQueryStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !['open', 'in-progress', 'closed'].includes(status)) {
        return res.status(400).json({ message: 'Valid status is required: open, in-progress, or closed' });
      }

      const updatedQuery = await contactService.updateContactQueryStatus(id, status);

      if (!updatedQuery) {
        return res.status(404).json({ message: 'Contact query not found' });
      }

      res.json({
        message: 'Contact query status updated successfully',
        query: updatedQuery
      });
    } catch (error) {
      console.error('Error updating contact query status:', error);
      next(error);
    }
  }
}

export const contactController = new ContactController();