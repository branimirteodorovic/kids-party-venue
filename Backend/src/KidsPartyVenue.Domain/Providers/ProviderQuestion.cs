namespace KidsPartyVenue.Domain.Providers;

/// <summary>
/// A question the owner answers for parents, on top of the fixed ones. Keyed by its position, so replacing the list
/// updates the rows in place.
/// </summary>
public sealed class ProviderQuestion : Entity
{
    public const int MaxCount = 5;
    public const int QuestionMaxLength = 200;
    public const int AnswerMaxLength = 1000;

    private ProviderQuestion()
    {
    }

    public Guid ProviderId { get; private set; }

    /// <summary>From 0, in the order the owner set.</summary>
    public int Position { get; private set; }

    public string Question { get; private set; } = string.Empty;

    public string Answer { get; private set; } = string.Empty;

    // Not a Result factory: only the aggregate creates questions, after Provider.ChangeVenueAnswers has checked them
    internal static ProviderQuestion Create(Guid providerId, int position, QuestionAndAnswer text) =>
        new()
        {
            ProviderId = providerId,
            Position = position,
            Question = text.Question,
            Answer = text.Answer
        };

    internal void Change(QuestionAndAnswer text)
    {
        Question = text.Question;
        Answer = text.Answer;
    }
}
