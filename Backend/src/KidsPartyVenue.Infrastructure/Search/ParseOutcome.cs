namespace KidsPartyVenue.Infrastructure.Search;

/// <summary>How a model call ended, for the log.</summary>
internal enum ParseOutcome
{
    Parsed,
    TimedOut,

    /// <summary>The caller stopped waiting.</summary>
    Cancelled,

    /// <summary>The API couldn't be reached or answered with an error.</summary>
    Failed,
    Refused,

    /// <summary>The model stopped before the end of its answer.</summary>
    Incomplete,

    /// <summary>The answer doesn't have the shape the model was asked for.</summary>
    Invalid
}
