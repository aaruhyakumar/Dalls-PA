describe('Tasks E2E Tests', () => {
  beforeEach(() => {
    cy.visit('/#login');
    cy.login();
  });

  afterEach(() => {
    cy.cleanupTestData();
  });

  it('creates a new task via Add/Edit Task screen', () => {
    cy.visit('/#add-task');

    cy.get('#task-title-input').type('Write documentation');
    cy.get('#task-notes-input').type('Complete API docs');
    cy.contains('button', 'High').click();
    cy.contains('button', /save task|add task|create task/i).click();

    cy.visit('/#all-tasks');
    cy.contains('Write documentation').should('be.visible');
  });

  it('displays task details and supports delete with confirmation', () => {
    cy.createTestTask({
      title: 'Test Detail Task',
      description: 'Task description',
      priority: 'medium',
    }).then(() => {
      cy.visit('/#all-tasks');
      cy.contains('Test Detail Task').click();
      cy.hash().should('eq', '#task-detail');
      cy.contains('Test Detail Task').should('be.visible');

      cy.contains('button', 'Delete').click();
      cy.contains('button', 'Confirm Delete').click();
      cy.visit('/#all-tasks');
      cy.contains('Test Detail Task').should('not.exist');
    });
  });

  it('filters and searches tasks in Inbox', () => {
    cy.createTestTask({ title: 'Alpha Filter Task', status: 'inbox' });
    cy.createTestTask({ title: 'Beta Second Task', status: 'scheduled' });

    cy.visit('/#all-tasks');
    cy.get('input[placeholder*="Search"]').type('Alpha');
    cy.contains('Alpha Filter Task').should('be.visible');
    cy.contains('Beta Second Task').should('not.exist');
  });
});
