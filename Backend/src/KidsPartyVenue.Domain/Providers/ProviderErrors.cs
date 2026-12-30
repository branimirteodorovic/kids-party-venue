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
    public static readonly Error TooManyExtras = Error.Validation("Providers.TooManyExtras", $"At most {ProviderExtra.MaxCount} extras can be added");
    public static readonly Error InvalidExtra = Error.Validation("Providers.InvalidExtra", $"Each extra needs a name of 1 to {ProviderExtra.NameMaxLength} characters, different from the others, a note of at most {ProviderExtra.NoteMaxLength} characters and a whole price from 1 to {ProviderExtra.MaxPrice:0}");
    public static readonly Error UnknownExtra = Error.Validation("Providers.UnknownExtra", "An extra ID is not one of this provider's extras");
    public static readonly Error AmenitiesNotForCategory = Error.Validation("Providers.AmenitiesNotForCategory", "Only venues have amenities");
    public static readonly Error UnknownMemberRole = Error.Validation("Providers.UnknownMemberRole", "Member role is not supported");
    public static readonly Error AlreadyClaimed = Error.Conflict("Providers.AlreadyClaimed", "The provider already has an owner");
    public static readonly Error AlreadyMember = Error.Conflict("Providers.AlreadyMember", "The user is already a member of the provider");
    public static readonly Error MemberNotFound = Error.NotFound("Providers.MemberNotFound", "The user is not a member of the provider");
    public static readonly Error LastOwner = Error.Conflict("Providers.LastOwner", "The provider's only owner can't be removed");
    public static readonly Error NotSubmittable = Error.Conflict("Providers.NotSubmittable", "Only a draft or a profile with requested changes can be submitted for review");
    public static readonly Error OwnerEmailNotConfirmed = Error.Conflict("Providers.OwnerEmailNotConfirmed", "An owner must confirm their email before the profile can be submitted for review");
    public static readonly Error BookingPolicyRequired = Error.Validation("Providers.BookingPolicyRequired", "The booking policy must be set before review");
    public static readonly Error VenueDetailsRequired = Error.Validation("Providers.VenueDetailsRequired", "Venue details must be set before review");
    public static readonly Error PhoneRequired = Error.Validation("Providers.PhoneRequired", "A phone number must be set before review");
    public static readonly Error OfferingRequired = Error.Validation("Providers.OfferingRequired", "A venue needs at least one offering before review");
    public static readonly Error NotPendingReview = Error.Conflict("Providers.NotPendingReview", "The provider is not waiting for review");
    public static readonly Error InReview = Error.Conflict("Providers.InReview", "The provider can't be changed while it is waiting for review");
    public static readonly Error ReviewNotesRequired = Error.Validation("Providers.ReviewNotesRequired", "Review notes are required");
    public static readonly Error ReviewNotesTooLong = Error.Validation("Providers.ReviewNotesTooLong", $"Review notes can't be longer than {Provider.ReviewNotesMaxLength} characters");
    public static readonly Error HideReasonRequired = Error.Validation("Providers.HideReasonRequired", "A reason for hiding or blocking is required");
    public static readonly Error HideReasonTooLong = Error.Validation("Providers.HideReasonTooLong", $"The reason for hiding or blocking can't be longer than {Provider.HiddenReasonMaxLength} characters");
    public static readonly Error NotPublished = Error.Conflict("Providers.NotPublished", "Only a published profile can be hidden");
    public static readonly Error AlreadyHidden = Error.Conflict("Providers.AlreadyHidden", "The provider is already hidden or blocked");
    public static readonly Error AlreadyBlocked = Error.Conflict("Providers.AlreadyBlocked", "The provider is already blocked");
    public static readonly Error NotHidden = Error.Conflict("Providers.NotHidden", "The provider is neither hidden nor blocked");
    public static readonly Error Blocked = Error.Conflict("Providers.Blocked", "A blocked provider can't be submitted for review");
    public static readonly Error NoChangesToApprove = Error.Conflict("Providers.NoChangesToApprove", "The provider has no changes waiting for a check");
    public static readonly Error NoChangesToReturn = Error.Conflict("Providers.NoChangesToReturn", "The provider has no changes waiting for a check");
    public static readonly Error ReturnCommentRequired = Error.Validation("Providers.ReturnCommentRequired", "A comment on what to fix is required");
    public static readonly Error ReturnCommentTooLong = Error.Validation("Providers.ReturnCommentTooLong", $"The comment can't be longer than {Provider.ReturnCommentMaxLength} characters");
}
