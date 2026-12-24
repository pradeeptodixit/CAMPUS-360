export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CAMPUS360 API',
    version: '1.0.0',
    description:
      'REST API for CAMPUS360 — The Intelligent Digital University Ecosystem. Conceptualized, Designed & Engineered by Pradeepto Dixit.',
    contact: { name: 'Pradeepto Dixit' },
  },
  servers: [{ url: '/api/v1', description: 'CAMPUS360 API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Dashboard' },
    { name: 'Academics' },
    { name: 'Schedule' },
    { name: 'Events' },
    { name: 'Intelligence' },
    { name: 'Passport' },
    { name: 'Projects' },
    { name: 'Community' },
    { name: 'Helpdesk' },
    { name: 'Operations' },
    { name: 'Admin' },
  ],
  paths: {
    '/health': {
      get: { tags: ['Health'], summary: 'Service health and MongoDB status', security: [] },
    },
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register student account', security: [] },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Authenticate and receive JWT', security: [] },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated user profile' },
      patch: { tags: ['Auth'], summary: 'Update profile, privacy, and accessibility settings' },
    },
    '/dashboard': {
      get: { tags: ['Dashboard'], summary: 'Role-specific live campus command centre metrics' },
    },
    '/courses': {
      get: { tags: ['Academics'], summary: 'List institution courses' },
      post: { tags: ['Academics'], summary: 'Create a course (Faculty/Admin)' },
    },
    '/assignments': {
      get: { tags: ['Academics'], summary: 'List assignments' },
      post: { tags: ['Academics'], summary: 'Create assignment (Faculty/Admin)' },
    },
    '/schedules': {
      get: { tags: ['Schedule'], summary: 'Get timetable schedules' },
      post: { tags: ['Schedule'], summary: 'Create schedule with conflict detection' },
    },
    '/schedules/check-conflicts': {
      post: { tags: ['Schedule'], summary: 'Check room, faculty, and section conflicts' },
    },
    '/events': {
      get: { tags: ['Events'], summary: 'List campus events' },
      post: { tags: ['Events'], summary: 'Create or propose campus event' },
    },
    '/certificates/verify/{code}': {
      get: { tags: ['Events'], summary: 'Publicly verify a digital certificate', security: [] },
    },
    '/intelligence/radar': {
      get: { tags: ['Intelligence'], summary: 'Explainable Student Success Radar' },
    },
    '/intelligence/opportunities': {
      get: { tags: ['Intelligence'], summary: 'Personalized rule-based recommendations' },
    },
    '/intelligence/pulse': {
      get: { tags: ['Intelligence'], summary: 'Privacy-preserving Campus Pulse analytics' },
    },
    '/passport': {
      get: { tags: ['Passport'], summary: 'Current user Skill Passport and achievements' },
    },
    '/passport/public/{institutionalId}': {
      get: { tags: ['Passport'], summary: 'Public privacy-controlled profile', security: [] },
    },
    '/projects': {
      get: { tags: ['Projects'], summary: 'List collaborative projects' },
      post: { tags: ['Projects'], summary: 'Create a project workspace' },
    },
    '/discussions': {
      get: { tags: ['Community'], summary: 'Paginated campus community discussions' },
      post: { tags: ['Community'], summary: 'Create a discussion or question' },
    },
    '/tickets': {
      get: { tags: ['Helpdesk'], summary: 'List smart helpdesk tickets' },
      post: { tags: ['Helpdesk'], summary: 'Submit a new helpdesk ticket' },
    },
    '/wallet': {
      get: { tags: ['Operations'], summary: 'Non-financial participation credit ledger' },
    },
    '/queues': {
      get: { tags: ['Operations'], summary: 'Live service queue tokens and wait estimates' },
      post: { tags: ['Operations'], summary: 'Book a service queue token' },
    },
    '/rooms': {
      get: { tags: ['Operations'], summary: 'Campus Digital Twin mapped buildings & rooms' },
    },
    '/knowledge': {
      get: { tags: ['Operations'], summary: 'Searchable Institutional Knowledge Hub' },
    },
    '/knowledge/ask': {
      post: { tags: ['Operations'], summary: 'Grounded institutional knowledge assistant' },
    },
    '/search': {
      get: { tags: ['Operations'], summary: 'Permission-aware global ecosystem search' },
    },
    '/feedback': {
      get: { tags: ['Operations'], summary: 'Campus Feedback & Improvement Lab ideas' },
    },
    '/emergency': {
      get: { tags: ['Operations'], summary: 'Active official emergency notices & contacts' },
    },
    '/admin/audit-logs': {
      get: { tags: ['Admin'], summary: 'Audit trail (Admin/Super Admin only)' },
    },
  },
};
