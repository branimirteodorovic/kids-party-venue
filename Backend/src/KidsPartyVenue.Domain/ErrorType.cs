namespace KidsPartyVenue.Domain;

public enum ErrorType
{
    Failure = 0,
    Validation = 1,
    Problem = 2,
    NotFound = 3,
    Conflict = 4,
    Unauthorized = 5,
    Forbidden = 6,

    /// <summary>Something the request needs can't answer right now; trying again later can work.</summary>
    Unavailable = 7
}
