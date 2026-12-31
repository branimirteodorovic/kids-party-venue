namespace KidsPartyVenue.Domain.Invitations;

public static class InvitationErrors
{
    public static readonly Error NotFound = Error.NotFound("Invitations.NotFound", "Invitation is not found");
    public static readonly Error NotActive = Error.Conflict("Invitations.NotActive", "The invitation was already used or revoked, or has expired");
    public static readonly Error Expired = Error.Conflict("Invitations.Expired", "The invitation link has expired");
    public static readonly Error InvalidToken = Error.Validation("Invitations.InvalidToken", "The invitation link is invalid or was replaced by a newer one");
    public static readonly Error EmailRequired = Error.Validation("Invitations.EmailRequired", "An email is required, because the invitation was not sent to one");
    public static readonly Error InvalidEmail = Error.Validation("Invitations.InvalidEmail", $"Email can't be blank or longer than {ProviderInvitation.EmailMaxLength} characters");
}
