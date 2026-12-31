describe('Habits E2E Tests', () => {
  beforeEach(() => {
    cy.visit('/#login');
    cy.login();
  });

  afterEach(() => {
    cy.cleanupTestData();
  });

  it('creates a habit, checks in once, and prevents duplicate check-in today', () => {
    cy.visit('/#habits');

    cy.contains('button', '+ Add Habit').click();
    cy.get('input[aria-label="Habit name"]').type('Morning Meditation');
    cy.get('select[aria-label="Habit frequency"]').select('daily');
    cy.contains('button', 'Save Habit').click();

    cy.contains('Morning Meditation').should('be.visible');

    cy.contains('article', 'Morning Meditation').contains('button', 'Check in today').click();
    cy.contains('article', 'Morning Meditation').contains('button', 'Checked in today').should('be.disabled');
  });

  it('edits and deletes a habit with confirmation', () => {
    cy.createTestHabit({ name: 'Reading', frequency: 'daily' }).then(() => {
      cy.visit('/#habits');

      cy.contains('article', 'Reading').contains('button', 'Edit').click();
      cy.get('select[aria-label="Edit habit frequency"]').select('weekly');
      cy.contains('button', 'Save').click();
      cy.contains('article', 'Reading').contains(/weekly/i).should('be.visible');

      cy.contains('article', 'Reading').contains('button', 'Delete').click();
      cy.contains('article', 'Reading').contains('button', 'Confirm').click();
      cy.contains('Reading').should('not.exist');
    });
  });
});
