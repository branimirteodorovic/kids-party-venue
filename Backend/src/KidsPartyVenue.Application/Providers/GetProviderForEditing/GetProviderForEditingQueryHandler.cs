using System.Data.Common;
using Dapper;
using KidsPartyVenue.Application.Abstractions.Storage;
using KidsPartyVenue.Application.Data;
using KidsPartyVenue.Application.Messaging;
using KidsPartyVenue.Application.Offerings;
using KidsPartyVenue.Domain;
using KidsPartyVenue.Domain.BookingPolicies;
using KidsPartyVenue.Domain.Providers;
using KidsPartyVenue.Domain.Venues;

namespace KidsPartyVenue.Application.Providers.GetProviderForEditing;

internal sealed class GetProviderForEditingQueryHandler(IDbConnectionFactory dbConnectionFactory, IFileStorage fileStorage)
    : IQueryHandler<GetProviderForEditingQuery, ProviderForEditingResponse>
{
    // xmin is the row version the update commands compare against; it's cast through text because xid has no cast to bigint
    private const string Sql = $"""
        SELECT
            id AS {nameof(ProviderRow.Id)},
            slug AS {nameof(ProviderRow.Slug)},
            name AS {nameof(ProviderRow.Name)},
            category AS {nameof(ProviderRow.Category)},
            description AS {nameof(ProviderRow.Description)},
            address AS {nameof(ProviderRow.Address)},
            city_id AS {nameof(ProviderRow.CityId)},
            district_id AS {nameof(ProviderRow.DistrictId)},
            ST_Y(location::geometry) AS {nameof(ProviderRow.Latitude)},
            ST_X(location::geometry) AS {nameof(ProviderRow.Longitude)},
            phone AS {nameof(ProviderRow.Phone)},
            area_label AS {nameof(ProviderRow.AreaLabel)},
            transit_note AS {nameof(ProviderRow.TransitNote)},
            parking_note AS {nameof(ProviderRow.ParkingNote)},
            tour_url AS {nameof(ProviderRow.TourUrl)},
            status AS {nameof(ProviderRow.Status)},
            claimed_at_utc IS NOT NULL AS {nameof(ProviderRow.IsClaimed)},
            review_notes AS {nameof(ProviderRow.ReviewNotes)},
            submitted_at_utc AS {nameof(ProviderRow.SubmittedAtUtc)},
            reviewed_at_utc AS {nameof(ProviderRow.ReviewedAtUtc)},
            hidden_at_utc AS {nameof(ProviderRow.HiddenAtUtc)},
            hidden_reason AS {nameof(ProviderRow.HiddenReason)},
            is_blocked AS {nameof(ProviderRow.IsBlocked)},
            pending_name AS {nameof(ProviderRow.PendingName)},
            pending_description AS {nameof(ProviderRow.PendingDescription)},
            pending_description_set AS {nameof(ProviderRow.PendingDescriptionSet)},
            changes_submitted_at_utc AS {nameof(ProviderRow.ChangesSubmittedAtUtc)},
            changes_returned_at_utc AS {nameof(ProviderRow.ChangesReturnedAtUtc)},
            changes_return_comment AS {nameof(ProviderRow.ChangesReturnComment)},
            booking_deposit_type AS {nameof(ProviderRow.DepositType)},
            booking_deposit_value AS {nameof(ProviderRow.DepositValue)},
            booking_deposit_due_days AS {nameof(ProviderRow.DepositDueDays)},
            booking_final_child_count_days AS {nameof(ProviderRow.FinalChildCountDays)},
            venue_max_children AS {nameof(ProviderRow.MaxChildren)},
            venue_max_adults AS {nameof(ProviderRow.MaxAdults)},
            venue_min_age AS {nameof(ProviderRow.MinAge)},
            venue_max_age AS {nameof(ProviderRow.MaxAge)},
            venue_own_cake AS {nameof(ProviderRow.OwnCake)},
            venue_own_cake_fee AS {nameof(ProviderRow.OwnCakeFee)},
            venue_own_food_and_drinks AS {nameof(ProviderRow.OwnFoodAndDrinks)},
            venue_own_food_and_drinks_fee AS {nameof(ProviderRow.OwnFoodAndDrinksFee)},
            venue_party AS {nameof(ProviderRow.Party)},
            venue_allergies AS {nameof(ProviderRow.Allergies)},
            venue_card_payment AS {nameof(ProviderRow.CardPayment)},
            venue_extra_children AS {nameof(ProviderRow.ExtraChildren)},
            venue_own_animator AS {nameof(ProviderRow.OwnAnimator)},
            xmin::text::bigint AS {nameof(ProviderRow.Version)}
        FROM providers
        WHERE id = @ProviderId;

        SELECT amenity_id
        FROM provider_amenities
        WHERE provider_id = @ProviderId
        ORDER BY amenity_id;

        SELECT question AS {nameof(QuestionResponse.Question)}, answer AS {nameof(QuestionResponse.Answer)}
        FROM provider_questions
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT icon AS {nameof(HighlightResponse.Icon)}, title AS {nameof(HighlightResponse.Title)},
               note AS {nameof(HighlightResponse.Note)}
        FROM provider_highlights
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT id AS {nameof(ExtraResponse.Id)}, name AS {nameof(ExtraResponse.Name)},
               note AS {nameof(ExtraResponse.Note)}, price AS {nameof(ExtraResponse.Price)}
        FROM provider_extras
        WHERE provider_id = @ProviderId
        ORDER BY position;

        SELECT {ProviderMediaRow.Columns}
        FROM provider_media
        WHERE provider_id = @ProviderId
        ORDER BY position;

        {OfferingSql.Active}
        """;

    public async Task<Result<ProviderForEditingResponse>> Handle(GetProviderForEditingQuery query, CancellationToken cancellationToken)
    {
        await using DbConnection dbConnection = await dbConnectionFactory.OpenConnectionAsync();

        await using SqlMapper.GridReader grid = await dbConnection.QueryMultipleAsync(
            new CommandDefinition(Sql, new { query.ProviderId }, cancellationToken: cancellationToken));

        ProviderRow? row = await grid.ReadSingleOrDefaultAsync<ProviderRow>();
        if (row is null)
        {
            return Result.Failure<ProviderForEditingResponse>(ProviderErrors.NotFound);
        }

        List<Guid> amenityIds = [.. await grid.ReadAsync<Guid>()];
        List<QuestionResponse> questions = [.. await grid.ReadAsync<QuestionResponse>()];
        List<HighlightResponse> highlights = [.. await grid.ReadAsync<HighlightResponse>()];
        List<ExtraResponse> extras = [.. await grid.ReadAsync<ExtraResponse>()];
        List<EditorMediaResponse> media =
            [.. (await grid.ReadAsync<ProviderMediaRow>()).Select(m => m.ToEditorResponse(row.Id, fileStorage))];
        List<OfferingResponse> offerings = await OfferingSql.ReadAsync(grid, withVersion: true);

        return new ProviderForEditingResponse
        {
            Id = row.Id,
            Slug = row.Slug,
            Name = row.Name,
            Category = Enum.Parse<ProviderCategory>(row.Category),
            Description = row.Description,
            Address = row.Address,
            CityId = row.CityId,
            DistrictId = row.DistrictId,
            Latitude = row.Latitude,
            Longitude = row.Longitude,
            Phone = row.Phone,
            AreaLabel = row.AreaLabel,
            TransitNote = row.TransitNote,
            ParkingNote = row.ParkingNote,
            TourUrl = row.TourUrl,
            Highlights = highlights,
            Offerings = offerings,
            Extras = extras,
            Media = media,
            Status = Enum.Parse<ProviderStatus>(row.Status),
            IsClaimed = row.IsClaimed,
            ReviewNotes = row.ReviewNotes,
            SubmittedAtUtc = row.SubmittedAtUtc,
            ReviewedAtUtc = row.ReviewedAtUtc,
            HiddenAtUtc = row.HiddenAtUtc,
            HiddenReason = row.HiddenReason,
            IsBlocked = row.IsBlocked,
            PendingChanges = row.ChangesSubmittedAtUtc is DateTime submittedAtUtc
                ? new PendingChangesResponse(
                    row.PendingName,
                    row.PendingDescriptionSet,
                    row.PendingDescription,
                    submittedAtUtc,
                    row.ChangesReturnedAtUtc,
                    row.ChangesReturnComment)
                : null,
            BookingPolicy = row.DepositType is null
                ? null
                : new BookingPolicyResponse(
                    Enum.Parse<DepositType>(row.DepositType),
                    row.DepositValue,
                    row.DepositDueDays,
                    row.FinalChildCountDays!.Value),
            VenueDetails = row.MaxChildren is null
                ? null
                : new VenueDetailsResponse(
                    row.MaxChildren.Value,
                    row.MaxAdults,
                    row.MinAge!.Value,
                    row.MaxAge!.Value),
            VenueAnswers = ToVenueAnswers(row),
            Questions = questions,
            AmenityIds = amenityIds,
            Version = (uint)row.Version
        };
    }

    private static VenueAnswersResponse? ToVenueAnswers(ProviderRow row) =>
        row.OwnCake is null && row.OwnFoodAndDrinks is null && row.Party is null && row.Allergies is null
        && row.CardPayment is null && row.ExtraChildren is null && row.OwnAnimator is null
            ? null
            : new VenueAnswersResponse(
                ParseOrNull<BringOwnRule>(row.OwnCake),
                row.OwnCakeFee,
                ParseOrNull<BringOwnRule>(row.OwnFoodAndDrinks),
                row.OwnFoodAndDrinksFee,
                ParseOrNull<PartyPrivacy>(row.Party),
                row.Allergies,
                row.CardPayment,
                row.ExtraChildren,
                ParseOrNull<BringOwnRule>(row.OwnAnimator));

    private static T? ParseOrNull<T>(string? value)
        where T : struct, Enum =>
        value is null ? null : Enum.Parse<T>(value);

    // The owned types share the providers row, and their check constraints make each set all-null or complete
    private sealed class ProviderRow
    {
        public Guid Id { get; init; }
        public string Slug { get; init; } = string.Empty;
        public string Name { get; init; } = string.Empty;
        public string Category { get; init; } = string.Empty;
        public string? Description { get; init; }
        public string Address { get; init; } = string.Empty;
        public Guid CityId { get; init; }
        public Guid? DistrictId { get; init; }
        public double Latitude { get; init; }
        public double Longitude { get; init; }
        public string? Phone { get; init; }
        public string? AreaLabel { get; init; }
        public string? TransitNote { get; init; }
        public string? ParkingNote { get; init; }
        public string? TourUrl { get; init; }
        public string Status { get; init; } = string.Empty;
        public bool IsClaimed { get; init; }
        public string? ReviewNotes { get; init; }
        public DateTime? SubmittedAtUtc { get; init; }
        public DateTime? ReviewedAtUtc { get; init; }
        public DateTime? HiddenAtUtc { get; init; }
        public string? HiddenReason { get; init; }
        public bool IsBlocked { get; init; }
        public string? PendingName { get; init; }
        public string? PendingDescription { get; init; }
        public bool PendingDescriptionSet { get; init; }
        public DateTime? ChangesSubmittedAtUtc { get; init; }
        public DateTime? ChangesReturnedAtUtc { get; init; }
        public string? ChangesReturnComment { get; init; }
        public string? DepositType { get; init; }
        public decimal? DepositValue { get; init; }
        public int? DepositDueDays { get; init; }
        public int? FinalChildCountDays { get; init; }
        public int? MaxChildren { get; init; }
        public int? MaxAdults { get; init; }
        public int? MinAge { get; init; }
        public int? MaxAge { get; init; }
        public string? OwnCake { get; init; }
        public int? OwnCakeFee { get; init; }
        public string? OwnFoodAndDrinks { get; init; }
        public int? OwnFoodAndDrinksFee { get; init; }
        public string? Party { get; init; }
        public string? Allergies { get; init; }
        public bool? CardPayment { get; init; }
        public string? ExtraChildren { get; init; }
        public string? OwnAnimator { get; init; }
        public long Version { get; init; }
    }
}
