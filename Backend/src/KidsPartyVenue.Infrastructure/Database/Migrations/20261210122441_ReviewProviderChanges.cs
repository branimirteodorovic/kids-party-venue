using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class ReviewProviderChanges : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "changes_return_comment",
                table: "providers",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "changes_returned_at_utc",
                table: "providers",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "changes_submitted_at_utc",
                table: "providers",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "pending_description",
                table: "providers",
                type: "character varying(5000)",
                maxLength: 5000,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "pending_description_set",
                table: "providers",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "pending_name",
                table: "providers",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers",
                sql: "(changes_submitted_at_utc IS NOT NULL) = (pending_name IS NOT NULL OR pending_description_set)\r\nAND (pending_description IS NULL OR pending_description_set)\r\nAND (changes_returned_at_utc IS NULL OR changes_submitted_at_utc IS NOT NULL)\r\nAND (changes_returned_at_utc IS NULL) = (changes_return_comment IS NULL)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "changes_return_comment",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "changes_returned_at_utc",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "changes_submitted_at_utc",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "pending_description",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "pending_description_set",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "pending_name",
                table: "providers");
        }
    }
}
