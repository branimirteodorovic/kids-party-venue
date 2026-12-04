using KidsPartyVenue.Domain.Slugs;

namespace KidsPartyVenue.Domain.Providers;

public static class ProviderErrors
{
    public static readonly Error NotFound = Error.NotFound("Providers.NotFound", "Provider is not found");
    public static readonly Error ConcurrencyConflict = Error.Conflict("Providers.ConcurrencyConflict", "The provider was changed by someone else; load it again and repeat the change");
    public static readonly Error InvalidSlug = Error.Validation("Providers.InvalidSlug", $"Slug must be lowercase letters and digits separated by hyphens, at most {UrlSlug.MaxLength} characters");
    public static readonly Error ReservedSlug = Error.Validation("Providers.ReservedSlug", "Slug is a word the public URLs use for something else");
    public static readonly Error NameRequired = Error.Validation("Providers.NameRequired", "Name is required");
    public static readonly Error NameTooLong = Error.Validation("Providers.NameTooLong", $"Name can't be longer than {Provider.NameMaxLength} characters");
    public static readonly Error UnknownCategory = Error.Validation("Providers.UnknownCategory", "Category is not supported");
    public static readonly Error DescriptionTooLong = Error.Validation("Providers.DescriptionTooLong", $"Description can't be longer than {Provider.DescriptionMaxLength} characters");
    public static readonly Error AddressRequired = Error.Validation("Providers.AddressRequired", "Address is required");
    public static readonly Error AddressTooLong = Error.Validation("Providers.AddressTooLong", $"Address can't be longer than {Provider.AddressMaxLength} characters");
    public static readonly Error DistrictNotInCity = Error.Validation("Providers.DistrictNotInCity", "The district is not in the provider's city");
    public static readonly Error DistrictRequired = Error.Validation("Providers.DistrictRequired", "A district is required in a city that has districts");
    public static readonly Error LocationOutsideSerbia = Error.Validation("Providers.LocationOutsideSerbia", "Location must be in Serbia");
    public static readonly Error VenueDetailsNotForCategory = Error.Validation("Providers.VenueDetailsNotForCategory", "Only venues have venue details");
    public static readonly Error VenueAnswersNotForCategory = Error.Validation("Providers.VenueAnswersNotForCategory", "Only venues answer parents' questions");
    public static readonly Error TooManyQuestions = Error.Validation("Providers.TooManyQuestions", $"At most {ProviderQuestion.MaxCount} questions of your own can be added");
    public static readonly Error InvalidQuestion = Error.Validation("Providers.InvalidQuestion", $"Each question needs a question of at most {ProviderQuestion.QuestionMaxLength} characters and an answer of at most {ProviderQuestion.AnswerMaxLength}");
    public static readonly Error AreaLabelTooLong = Error.Validation("Providers.AreaLabelTooLong", $"Area label can't be longer than {Provider.AreaLabelMaxLength} characters");
    public static readonly Error NoteTooLong = Error.Validation("Providers.NoteTooLong", $"Transit and parking notes can't be longer than {Provider.NoteMaxLength} characters");
    public static readonly Error InvalidTourUrl = Error.Validation("Providers.InvalidTourUrl", $"The tour link must be an https address of at most {Provider.TourUrlMaxLength} characters");
    public static readonly Error TooManyHighlights = Error.Validation("Providers.TooManyHighlights", $"At most {ProviderHighlight.MaxCount} highlights can be added");
    public static readonly Error InvalidHighlight = Error.Validation("Providers.InvalidHighlight", $"Each highlight needs an icon name, a title of at most {ProviderHighlight.TitleMaxLength} characters and a note of at most {ProviderHighlight.NoteMaxLength}");
    public static readonly Error AmenitiesNotForCategory = Error.Validation("Providers.AmenitiesNotForCategory", "Only venues have amenities");
    public static readonly Error UnknownMemberRole = Error.Validation("Providers.UnknownMemberRole", "Member role is not supported");
    public static readonly Error AlreadyMember = Error.Conflict("Providers.AlreadyMember", "The user is already a member of the provider");
    public static readonly Error MemberNotFound = Error.NotFound("Providers.MemberNotFound", "The user is not a member of the provider");
    public static readonly Error LastOwner = Error.Conflict("Providers.LastOwner", "The provider's only owner can't be removed");
    public static readonly Error NotSubmittable = Error.Conflict("Providers.NotSubmittable", "Only a draft or a profile with requested changes can be submitted for review");
    public static readonly Error BookingPolicyRequired = Error.Validation("Providers.BookingPolicyRequired", "The booking policy must be set before review");
    public static readonly Error VenueDetailsRequired = Error.Validation("Providers.VenueDetailsRequired", "Venue details must be set before review");
    public static readonly Error PhoneRequired = Error.Validation("Providers.PhoneRequired", "A phone number must be set before review");
    public static readonly Error NotPendingReview = Error.Conflict("Providers.NotPendingReview", "The provider is not waiting for review");
    public static readonly Error InReview = Error.Conflict("Providers.InReview", "The provider can't be changed while it is waiting for review");
    public static readonly Error ReviewNotesRequired = Error.Validation("Providers.ReviewNotesRequired", "Review notes are required");
    public static readonly Error ReviewNotesTooLong = Error.Validation("Providers.ReviewNotesTooLong", $"Review notes can't be longer than {Provider.ReviewNotesMaxLength} characters");
    public static readonly Error SuspensionReasonRequired = Error.Validation("Providers.SuspensionReasonRequired", "A suspension reason is required");
    public static readonly Error SuspensionReasonTooLong = Error.Validation("Providers.SuspensionReasonTooLong", $"Suspension reason can't be longer than {Provider.SuspensionReasonMaxLength} characters");
    public static readonly Error AlreadySuspended = Error.Conflict("Providers.AlreadySuspended", "The provider is already suspended");
    public static readonly Error NotSuspended = Error.Conflict("Providers.NotSuspended", "The provider is not suspended");
    public static readonly Error NoChangesToApprove = Error.Conflict("Providers.NoChangesToApprove", "The provider has no changes waiting for a check");
}
