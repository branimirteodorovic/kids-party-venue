using FluentValidation;

namespace KidsPartyVenue.Application.Users.ResendConfirmationEmail;

/// <summary>The command has no input; the user comes from the token.</summary>
internal sealed class ResendConfirmationEmailCommandValidator : AbstractValidator<ResendConfirmationEmailCommand>;
