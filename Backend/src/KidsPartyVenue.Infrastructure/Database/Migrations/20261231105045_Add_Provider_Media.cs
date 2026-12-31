using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Add_Provider_Media : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers");

            migrationBuilder.CreateTable(
                name: "provider_media",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    caption = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    width = table.Column<int>(type: "integer", nullable: false),
                    height = table.Column<int>(type: "integer", nullable: false),
                    is_pending = table.Column<bool>(type: "boolean", nullable: false),
                    created_at_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_provider_media", x => x.id);
                    table.ForeignKey(
                        name: "fk_provider_media_providers_provider_id",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers",
                sql: "(changes_submitted_at_utc IS NOT NULL OR (pending_name IS NULL AND NOT pending_description_set))\r\nAND (pending_description IS NULL OR pending_description_set)\r\nAND (changes_returned_at_utc IS NULL OR changes_submitted_at_utc IS NOT NULL)\r\nAND (changes_returned_at_utc IS NULL) = (changes_return_comment IS NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_provider_media_provider_id",
                table: "provider_media",
                column: "provider_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "provider_media");

            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_pending_changes",
                table: "providers",
                sql: "(changes_submitted_at_utc IS NOT NULL) = (pending_name IS NOT NULL OR pending_description_set)\r\nAND (pending_description IS NULL OR pending_description_set)\r\nAND (changes_returned_at_utc IS NULL OR changes_submitted_at_utc IS NOT NULL)\r\nAND (changes_returned_at_utc IS NULL) = (changes_return_comment IS NULL)");
        }
    }
}
