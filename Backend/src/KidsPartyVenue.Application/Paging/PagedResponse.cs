namespace KidsPartyVenue.Application.Paging;

/// <summary>One page of a list. Pages start at 1; a page past the end has no items but the right total.</summary>
public sealed record PagedResponse<T>(List<T> Items, int Page, int PageSize, int TotalCount);
