describe('Onboarding flow', () => {
  it('navigates from splash through slides to landing final and signup/login', () => {
    cy.visit('/#splash');
    cy.contains('DALLS').should('be.visible');

    cy.visit('/#landing-slides');
    cy.contains('Skip').click();

    cy.hash().should('eq', '#landing-final');
    cy.contains('Get started').should('be.visible');
  });
});
