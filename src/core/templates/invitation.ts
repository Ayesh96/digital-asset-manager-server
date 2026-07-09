interface InvitationEmailProps {
  inviterName: string;
  teamName: string;
  inviteLink: string;
  recipientEmail: string;
}

export function generateInvitationEmail(props: InvitationEmailProps): string {
  const { inviterName, teamName, inviteLink, recipientEmail } = props;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>You're Invited to Join ${teamName} on Digital Asset Manager!</title>
        <style>
            body {
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                line-height: 1.6;
                color: #333333;
                background-color: #f4f4f4;
                margin: 0;
                padding: 0;
            }
            .container {
                max-width: 600px;
                margin: 20px auto;
                background-color: #ffffff;
                padding: 30px;
                border-radius: 8px;
                box-shadow: 0 0 10px rgba(0, 0, 0, 0.05);
            }
            .header {
                text-align: center;
                padding-bottom: 20px;
                border-bottom: 1px solid #eeeeee;
            }
            .header h1 {
                color: #3498db;
                font-size: 24px;
                margin: 0;
            }
            .content {
                padding-top: 20px;
            }
            .content p {
                margin-bottom: 15px;
            }
            .button-container {
                text-align: center;
                margin: 30px 0;
            }
            .button {
                background-color: #3498db;
                color: #ffffff;
                padding: 12px 25px;
                text-decoration: none;
                border-radius: 5px;
                font-weight: bold;
            }
            .footer {
                text-align: center;
                padding-top: 20px;
                margin-top: 20px;
                border-top: 1px solid #eeeeee;
                font-size: 12px;
                color: #888888;
            }
            .footer a {
                color: #3498db;
                text-decoration: none;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Invitation to Join Digital Asset Manager</h1>
            </div>
            <div class="content">
                <p>Hi there,</p>
                <p>You've been invited by <strong>${inviterName}</strong> to join the team <strong>${teamName}</strong> on Digital Asset Manager!</p>
                <p>Digital Asset Manager helps teams manage their digital assets efficiently, streamline workflows, and collaborate seamlessly.</p>
                <p>To accept the invitation and set up your account, please click the link below:</p>
                <div class="button-container">
                    <a href="${inviteLink}" class="button">Accept Invitation</a>
                </div>
                <p>This invitation was sent to ${recipientEmail}. If you did not expect this invitation, please ignore this email.</p>
                <p>Thank you,<br>The Digital Asset Manager Team</p>
            </div>
            <div class="footer">
                <p>&copy; ${new Date().getFullYear()} Digital Asset Manager. All rights reserved.</p>
                <p>
                    <a href="#">Privacy Policy</a> | <a href="#">Terms of Service</a>
                </p>
            </div>
        </div>
    </body>
    </html>
  `;
}
