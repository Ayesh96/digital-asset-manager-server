import { Request, Response, NextFunction } from 'express';
import { foundingMemberService } from './founding-members.service';

class FoundingMemberController {
  async submitApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, company, role, bottleneck, subject, source, consentedAt } = req.body;

      // Basic validation
      if (!name || !email) {
        return res.status(400).json({ 
          message: 'Missing required fields: name and email are required.' 
        });
      }

      // Simple email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Invalid email format' });
      }

      const application = await foundingMemberService.createFoundingMember({
        name,
        email,
        company,
        role,
        bottleneck,
        subject: subject || "Founding Member Application",
        source: source || "FoundingMembersPage",
        consentedAt
      });

      res.status(201).json({
        message: 'Application submitted successfully',
        id: application.id
      });
    } catch (error) {
      console.error('Error submitting application:', error);
      next(error);
    }
  }

  async getAllApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const applications = await foundingMemberService.getAllFoundingMembers();
      res.json(applications);
    } catch (error) {
      console.error('Error fetching applications:', error);
      next(error);
    }
  }
}

export const foundingMemberController = new FoundingMemberController();
