import './commands';

Cypress.on('uncaught:exception', () => false);

Cypress.Commands.add('login', (email = 'test@example.com', password = 'Password123') => {
  return cy.request({
    method: 'POST',
    url: `${Cypress.env('apiUrl')}/auth/login`,
    body: { email, password },
  }).then((response) => {
    const token = response.body?.data?.token;
    return cy.window().then((win) => {
      if (token) win.sessionStorage.setItem('dalls_token', token);
      win.location.hash = '#today';
    });
  });
});

Cypress.Commands.add('logout', () => {
  return cy.window().then((win) => {
    win.sessionStorage.removeItem('dalls_token');
    win.location.hash = '#login';
  });
});
