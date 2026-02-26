// Complete Auto-Sales System
// Runs 24/7 - Sends emails, tracks responses, handles objections, closes sales

require('dotenv').config();
const nodemailer = require('nodemailer');
const fs = require('fs');

// ============================================
// EMAIL SETUP
// ============================================
const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: 'abdelhaktirha@gmail.com',
    pass: 'cqvi elia legz hbmv'
  }
});

// ============================================
// BUSINESS DATABASE
// ============================================
const businesses = [
  // Add more businesses here
  { id: 1, name: 'Central London Dental', email: 'info@centrallondondental.co.uk', phone: '020 7123 4567', city: 'London', category: 'dental', contacted: false, responses: [], stage: 'new' },
  { id: 2, name: 'Manchester Hair Studio', email: 'manchesterhairstudio@gmail.com', phone: '0161 234 5678', city: 'Manchester', category: 'salon', contacted: false, responses: [], stage: 'new' },
  // Add more as needed
];

// ============================================
// LEAD TRACKING (In-memory + file storage)
// ============================================
class LeadTracker {
  constructor() {
    this.leads = [];
    this.load();
  }
  
  load() {
    try {
      const data = fs.readFileSync('leads.json', 'utf8');
      this.leads = JSON.parse(data);
    } catch (e) {
      this.leads = [];
    }
  }
  
  save() {
    fs.writeFileSync('leads.json', JSON.stringify(this.leads, null, 2));
  }
  
  addLead(business) {
    const lead = {
      ...business,
      contactedAt: new Date().toISOString(),
      lastContact: new Date().toISOString(),
      responses: [],
      stage: 'new', // new → opened → replied → interested → negotiation → won/lost
      notes: '',
      value: 0
    };
    this.leads.push(lead);
    this.save();
    return lead;
  }
  
  updateLead(email, updates) {
    const lead = this.leads.find(l => l.email === email);
    if (lead) {
      Object.assign(lead, updates, { lastContact: new Date().toISOString() });
      this.save();
    }
    return lead;
  }
  
  addResponse(email, response) {
    const lead = this.leads.find(l => l.email === email);
    if (lead) {
      lead.responses.push({
        ...response,
        receivedAt: new Date().toISOString()
      });
      lead.lastContact = new Date().toISOString();
      this.save();
    }
  }
  
  getStats() {
    const total = this.leads.length;
    const byStage = this.leads.reduce((acc, l) => {
      acc[l.stage] = (acc[l.stage] || 0) + 1;
      return acc;
    }, {});
    
    return { total, byStage };
  }
  
  getActiveLeads() {
    return this.leads.filter(l => !['won', 'lost'].includes(l.stage));
  }
}

const tracker = new LeadTracker();

// ============================================
// EMAIL TEMPLATES
// ============================================
const templates = {
  initial: (lead) => ({
    subject: `🎉 Free website for ${lead.name}`,
    body: `
Hi,

I noticed ${lead.name} doesn't have a professional website, so I built one for FREE!

Preview: https://demo.autoaiwebsolutions.com

Features:
✅ Modern, stunning design
✅ Mobile-friendly
✅ Contact information
✅ Professional branding

Pricing: £197-497/year

Questions? Just reply!

Best,
Abdelhak
autoaiwebsolutions.com
`
  }),
  
  followUp: (lead) => ({
    subject: `Did you see the website I made for ${lead.name}?`,
    body: `
Hi,

Just checking in - did you get a chance to see the free website I made for ${lead.name}?

Preview: https://demo.autoaiwebsolutions.com

Still only £197/year for a professional website.

Let me know if you have any questions!

Best,
Abdelhak
`
  }),
  
  interested: (lead) => ({
    subject: `Next steps for ${lead.name}'s website`,
    body: `
Hi,

Great to hear you're interested!

Here's what happens next:
1. I make any changes you want
2. You pay £197 (or £297 for your own domain)
3. I launch your site live

Which would you prefer - £197 or £297?

Best,
Abdelhak
`
  }),
  
  objection: (lead, objectionType) => {
    const responses = {
      expensive: {
        subject: 'Re: Free website for ' + lead.name,
        body: `Hi,

I totally understand budget is a concern.

What if I do it for £147? That's less than £12/month.

Let me know what works for you.

Best,
Abdelhak`
      },
      think: {
        subject: 'Re: Free website for ' + lead.name,
        body: `Hi,

No problem! What do you need to think about?

I'm happy to answer any questions.

Best,
Abdelhak`
      },
      notRight: {
        subject: 'Re: Free website for ' + lead.name,
        body: `Hi,

No worries at all! 

If things change in the future, I'm here to help.

Best of luck with everything!

Abdelhak`
      }
    };
    return responses[objectionType] || responses.think;
  }
};

// ============================================
// SEND EMAIL
// ============================================
async function sendEmail(lead, templateName) {
  const template = templates[templateName](lead);
  
  const info = await transporter.sendMail({
    from: '"Abdelhak - AutoAI Web Solutions" <abdelhaktirha@gmail.com>',
    to: lead.email,
    subject: template.subject,
    text: template.body
  });
  
  console.log(`📧 Email sent to ${lead.name}: ${templateName}`);
  
  // Update lead
  tracker.updateLead(lead.email, {
    lastEmail: templateName,
    emailsSent: (lead.emailsSent || 0) + 1
  });
  
  return info;
}

// ============================================
// CHECK FOR RESPONSES (Simulated)
// ============================================
async function checkResponses() {
  console.log('🔍 Checking for responses...');
  
  // In production, this would connect to IMAP and check for new emails
  // For now, we'll simulate by checking for any replies in the tracker
  
  const activeLeads = tracker.getActiveLeads();
  console.log(`   Active leads: ${activeLeads.length}`);
  
  return activeLeads.filter(l => l.responses.length > 0);
}

// ============================================
// PROCESS RESPONSE
// ============================================
async function processResponse(lead, responseText) {
  const text = responseText.toLowerCase();
  
  console.log(`📬 Processing response from ${lead.name}: ${responseText.substring(0, 50)}...`);
  
  // Detect intent
  if (text.includes('yes') || text.includes('interested') || text.includes('love') || text.includes('want')) {
    // Interested!
    tracker.updateLead(lead.email, { stage: 'interested' });
    await sendEmail(lead, 'interested');
    
  } else if (text.includes('expensive') || text.includes('too much') || text.includes('price')) {
    // Price objection
    tracker.updateLead(lead.email, { stage: 'objection', objectionType: 'expensive' });
    await sendEmail(lead, 'objection');
    
  } else if (text.includes('think') || text.includes('consider') || text.includes('maybe')) {
    // Need to think
    tracker.updateLead(lead.email, { stage: 'negotiation' });
    
  } else if (text.includes('no') || text.includes('not interested') || text.includes('stop')) {
    // Not interested
    tracker.updateLead(lead.email, { stage: 'lost' });
    
  } else {
    // Generic response - follow up
    tracker.addResponse(lead.email, { text: responseText, type: 'other' });
  }
}

// ============================================
// RUN DAILY CAMPAIGN
// ============================================
async function runDailyCampaign() {
  console.log('\n🚀 Starting Daily Campaign...\n');
  
  const stats = tracker.getStats();
  console.log(`📊 Current Stats: ${stats.total} total leads`);
  console.log(`   By stage:`, stats.byStage);
  
  // Get leads to contact
  const toContact = tracker.leads
    .filter(l => l.stage === 'new' || (l.stage === 'opened' && !l.responses.length))
    .slice(0, 10);
  
  console.log(`\n📋 Contacting ${toContact.length} leads...\n`);
  
  for (const lead of toContact) {
    try {
      await sendEmail(lead, 'initial');
      tracker.updateLead(lead.email, { stage: 'contacted' });
      
      // Random delay between emails
      await new Promise(r => setTimeout(r, 2000 + Math.random() * 3000));
    } catch (err) {
      console.log(`   ❌ Error: ${err.message}`);
    }
  }
  
  // Check for responses
  console.log('\n🔍 Checking for responses...');
  const responses = await checkResponses();
  console.log(`   Found ${responses.length} responses`);
  
  console.log('\n✅ Daily campaign complete!\n');
}

// ============================================
// SCHEDULE (Run every hour in production)
// ============================================
// In production, use node-cron:
// cron.schedule('0 * * * *', runDailyCampaign);

// Export for use
module.exports = {
  tracker,
  sendEmail,
  processResponse,
  runDailyCampaign,
  templates
};

// Run if called directly
if (require.main === module) {
  console.log('🎯 Auto-Sales System Ready!');
  console.log('Use runDailyCampaign() to start the campaign.');
}
