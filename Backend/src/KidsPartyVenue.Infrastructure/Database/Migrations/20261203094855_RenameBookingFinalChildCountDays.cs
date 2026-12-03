using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class RenameBookingFinalChildCountDays : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_booking_policy_complete",
                table: "providers");

            migrationBuilder.RenameColumn(
                name: "booking_free_cancellation_days",
                table: "providers",
                newName: "booking_final_child_count_days");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_booking_policy_complete",
                table: "providers",
                sql: "(booking_deposit_type IS NULL AND booking_deposit_value IS NULL\n    AND booking_deposit_due_days IS NULL AND booking_final_child_count_days IS NULL)\nOR (booking_deposit_type IS NOT NULL AND booking_final_child_count_days IS NOT NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_booking_policy_complete",
                table: "providers");

            migrationBuilder.RenameColumn(
                name: "booking_final_child_count_days",
                table: "providers",
                newName: "booking_free_cancellation_days");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_booking_policy_complete",
                table: "providers",
                sql: "(booking_deposit_type IS NULL AND booking_deposit_value IS NULL\r\n    AND booking_deposit_due_days IS NULL AND booking_free_cancellation_days IS NULL)\r\nOR (booking_deposit_type IS NOT NULL AND booking_free_cancellation_days IS NOT NULL)");
        }
    }
}
