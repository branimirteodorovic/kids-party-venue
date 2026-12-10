using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class RenameSuspensionToHidden : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_suspension",
                table: "providers");

            migrationBuilder.RenameColumn(
                name: "suspension_reason",
                table: "providers",
                newName: "hidden_reason");

            migrationBuilder.RenameColumn(
                name: "suspended_at_utc",
                table: "providers",
                newName: "hidden_at_utc");

            migrationBuilder.AddColumn<bool>(
                name: "is_blocked",
                table: "providers",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_blocked",
                table: "providers",
                sql: "NOT is_blocked OR hidden_at_utc IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_hidden",
                table: "providers",
                sql: "(hidden_at_utc IS NULL) = (hidden_reason IS NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_blocked",
                table: "providers");

            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_hidden",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "is_blocked",
                table: "providers");

            migrationBuilder.RenameColumn(
                name: "hidden_reason",
                table: "providers",
                newName: "suspension_reason");

            migrationBuilder.RenameColumn(
                name: "hidden_at_utc",
                table: "providers",
                newName: "suspended_at_utc");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_suspension",
                table: "providers",
                sql: "(suspended_at_utc IS NULL) = (suspension_reason IS NULL)");
        }
    }
}
