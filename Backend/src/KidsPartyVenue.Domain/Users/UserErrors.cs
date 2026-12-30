namespace KidsPartyVenue.Domain.Users;

public static class UserErrors
{
    public static readonly Error InvalidCredentials = Error.Unauthorized("Users.InvalidCredentials", "Email or password is incorrect");
    public static readonly Error EmailTaken = Error.Conflict("Users.EmailTaken", "Email is taken");
    public static readonly Error LockedOut = Error.Forbidden("Users.LockedOut", "Account is locked out");
    public static readonly Error RoleAssignmentFailed = Error.Failure("Users.RoleAssignmentFailed", "Could not assign a role to the user");
    public static readonly Error InvalidRefreshToken = Error.Unauthorized("Users.InvalidRefreshToken", "Refresh token is invalid");
    public static readonly Error NotFound = Error.NotFound("Users.NotFound", "User is not found");
    public static readonly Error IdentityIdMalformed = Error.Validation("Users.IdentityIdMalformed", "IdentityId is malformed");
    public static readonly Error InvalidConfirmationToken = Error.Validation("Users.InvalidConfirmationToken", "The confirmation link is invalid or has expired");
    public static readonly Error InvalidPasswordResetToken = Error.Validation("Users.InvalidPasswordResetToken", "The password reset link is invalid, was already used or has expired");
    public static readonly Error EmailAlreadyConfirmed = Error.Conflict("Users.EmailAlreadyConfirmed", "The email is already confirmed");
    public static readonly Error ConfirmationEmailLimit = Error.Conflict("Users.ConfirmationEmailLimit", "A confirmation email was sent recently or too many times today; try again later");
    public static readonly Error FullNameRequired = Error.Validation("Users.FullNameRequired", "Full name is required");
    public static readonly Error FullNameTooLong = Error.Validation("Users.FullNameTooLong", $"Full name can't be longer than {UserProfile.FullNameMaxLength} characters");
}
