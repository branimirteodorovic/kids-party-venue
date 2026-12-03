namespace KidsPartyVenue.Domain.Venues;

public static class VenueAnswersErrors
{
    public static readonly Error UnknownRule = Error.Validation("VenueAnswers.UnknownRule", "The answer is not supported");
    public static readonly Error UnknownPartyPrivacy = Error.Validation("VenueAnswers.UnknownPartyPrivacy", "The party answer is not supported");
    public static readonly Error CakeFeeRequired = Error.Validation("VenueAnswers.CakeFeeRequired", "A fee is required when parents pay to bring their own cake");
    public static readonly Error FeeNotAllowed = Error.Validation("VenueAnswers.FeeNotAllowed", "A fee can only be given when the answer is with a fee");
    public static readonly Error InvalidFee = Error.Validation("VenueAnswers.InvalidFee", $"A fee must be from 1 to {VenueAnswers.FeeLimit} RSD");
    public static readonly Error TextTooLong = Error.Validation("VenueAnswers.TextTooLong", $"An answer can't be longer than {VenueAnswers.TextMaxLength} characters");
}
