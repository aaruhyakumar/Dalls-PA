describe('Authentication Flow', () => {
  const testUser = {
    email: `e2e-${Date.now()}@example.com`,
    password: 'TestPassword1',
    fullName: 'E2E Test User',
  };

  it('registers a new user and lands in onboarding or dashboard', () => {
    cy.visit('/#signup');

    cy.get('#fullName').type(testUser.fullName);
    cy.get('#email').type(testUser.email);
    cy.get('#password').type(testUser.password);
    cy.get('button[type="submit"]').click();

    cy.hash().should('match', /#(welcome-permissions|today)/);
  });

  it('logs in with valid credentials', () => {
    cy.visit('/#login');

    cy.get('input[type="email"]').type(testUser.email);
    cy.get('#login-pass').type(testUser.password);
    cy.get('button[type="submit"]').click();

    cy.hash().should('match', /#(today|welcome-permissions)/);
  });

  it('shows an error for invalid credentials without clearing auth state', () => {
    cy.visit('/#login');

    cy.get('input[type="email"]').type('wrong@example.com');
    cy.get('#login-pass').type('WrongPass123');
    cy.get('button[type="submit"]').click();

    cy.get('p').contains(/invalid|failed|error/i).should('be.visible');
  });

  it('logs out from settings after confirmation', () => {
    cy.visit('/#login');
    cy.get('input[type="email"]').type(testUser.email);
    cy.get('#login-pass').type(testUser.password);
    cy.get('button[type="submit"]').click();
    cy.hash().should('match', /#(today|welcome-permissions)/);

    cy.visit('/#settings');
    cy.contains('button', 'Log out').click();
    cy.contains('button', 'Confirm Log Out').click();

    cy.hash().should('eq', '#login');
  });
});
