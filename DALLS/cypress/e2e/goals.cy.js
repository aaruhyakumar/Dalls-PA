describe('Goals E2E Tests', () => {
  beforeEach(() => {
    cy.visit('/#login');
    cy.login();
  });

  afterEach(() => {
    cy.cleanupTestData();
  });

  it('creates a new goal, adjusts progress, edits, and deletes with confirmation', () => {
    cy.visit('/#goals');

    cy.contains('button', '+ Add Goal').click();
    cy.get('input[aria-label="Goal title"]').type('Learn Testing');
    cy.get('input[aria-label="Progress target value"]').clear().type('100');
    cy.contains('button', 'Save Goal').click();

    cy.contains('Learn Testing').should('be.visible');

    cy.contains('article', 'Learn Testing').contains('button', '+10%').click();
    cy.contains('article', 'Learn Testing').contains('10%').should('be.visible');

    cy.contains('article', 'Learn Testing').contains('button', 'Edit').click();
    cy.get('input[aria-label="Edit goal title"]').clear().type('Master Testing');
    cy.contains('article', 'Master Testing').contains('button', 'Save').click();
    cy.contains('Master Testing').should('be.visible');

    cy.contains('article', 'Master Testing').contains('button', 'Delete').click();
    cy.contains('article', 'Master Testing').contains('button', 'Confirm').click();
    cy.contains('Master Testing').should('not.exist');
  });

  it('displays API-created goal progress percentage correctly', () => {
    cy.createTestGoal({
      title: 'Goal with Progress',
      progressCurrent: 60,
      progressTarget: 200,
    }).then(() => {
      cy.visit('/#goals');
      cy.contains('Goal with Progress').should('be.visible');
      cy.contains('30%').should('be.visible');
    });
  });
});
