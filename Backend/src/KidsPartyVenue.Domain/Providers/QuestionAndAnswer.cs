namespace KidsPartyVenue.Domain.Providers;

/// <summary>An owner's own question with its answer, as sent; <see cref="Provider.ChangeVenueAnswers"/> checks it.</summary>
public sealed record QuestionAndAnswer(string Question, string Answer);
