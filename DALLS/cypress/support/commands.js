Cypress.Commands.add('waitForApi', (alias) => {
  cy.wait(alias).its('response.statusCode').should('be.oneOf', [200, 201]);
});

Cypress.Commands.add('createTestTask', (taskData) => {
  return cy.window().then((win) =>
    cy.request({
      method: 'POST',
      url: `${Cypress.env('apiUrl')}/tasks`,
      headers: { Authorization: `Bearer ${win.sessionStorage.getItem('dalls_token')}` },
      body: taskData,
    })
  );
});

Cypress.Commands.add('createTestGoal', (goalData) => {
  return cy.window().then((win) =>
    cy.request({
      method: 'POST',
      url: `${Cypress.env('apiUrl')}/goals`,
      headers: { Authorization: `Bearer ${win.sessionStorage.getItem('dalls_token')}` },
      body: goalData,
    })
  );
});

Cypress.Commands.add('createTestHabit', (habitData) => {
  return cy.window().then((win) =>
    cy.request({
      method: 'POST',
      url: `${Cypress.env('apiUrl')}/habits`,
      headers: { Authorization: `Bearer ${win.sessionStorage.getItem('dalls_token')}` },
      body: habitData,
    })
  );
});

Cypress.Commands.add('cleanupTestData', () => {
  return cy.window().then((win) => {
    const token = win.sessionStorage.getItem('dalls_token');
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    cy.request({ method: 'GET', url: `${Cypress.env('apiUrl')}/tasks`, headers, failOnStatusCode: false }).then((res) => {
      (res.body?.data?.tasks || []).forEach((task) => {
        cy.request({ method: 'DELETE', url: `${Cypress.env('apiUrl')}/tasks/${task.id}`, headers, failOnStatusCode: false });
      });
    });

    cy.request({ method: 'GET', url: `${Cypress.env('apiUrl')}/goals`, headers, failOnStatusCode: false }).then((res) => {
      (res.body?.data?.goals || []).forEach((goal) => {
        cy.request({ method: 'DELETE', url: `${Cypress.env('apiUrl')}/goals/${goal.id}`, headers, failOnStatusCode: false });
      });
    });

    cy.request({ method: 'GET', url: `${Cypress.env('apiUrl')}/habits`, headers, failOnStatusCode: false }).then((res) => {
      (res.body?.data?.habits || []).forEach((habit) => {
        cy.request({ method: 'DELETE', url: `${Cypress.env('apiUrl')}/habits/${habit.id}`, headers, failOnStatusCode: false });
      });
    });
  });
});
