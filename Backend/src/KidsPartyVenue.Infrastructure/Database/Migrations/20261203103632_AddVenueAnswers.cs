using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddVenueAnswers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "venue_allergies",
                table: "providers",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "venue_card_payment",
                table: "providers",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "venue_extra_children",
                table: "providers",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "venue_own_animator",
                table: "providers",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "venue_own_cake",
                table: "providers",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "venue_own_cake_fee",
                table: "providers",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "venue_own_food_and_drinks",
                table: "providers",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "venue_own_food_and_drinks_fee",
                table: "providers",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "venue_party",
                table: "providers",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "provider_questions",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    question = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    answer = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_provider_questions", x => new { x.provider_id, x.position });
                    table.ForeignKey(
                        name: "fk_provider_questions_providers_provider_id",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_venue_answers_category",
                table: "providers",
                sql: "category = 'Venue'\r\nOR (venue_own_cake IS NULL AND venue_own_food_and_drinks IS NULL AND venue_party IS NULL\r\n    AND venue_allergies IS NULL AND venue_card_payment IS NULL AND venue_extra_children IS NULL\r\n    AND venue_own_animator IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_venue_cake_fee",
                table: "providers",
                sql: "(venue_own_cake_fee IS NOT NULL) = (venue_own_cake IS NOT DISTINCT FROM 'WithFee')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_providers_venue_food_fee",
                table: "providers",
                sql: "venue_own_food_and_drinks_fee IS NULL OR venue_own_food_and_drinks = 'WithFee'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "provider_questions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_venue_answers_category",
                table: "providers");

            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_venue_cake_fee",
                table: "providers");

            migrationBuilder.DropCheckConstraint(
                name: "ck_providers_venue_food_fee",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_allergies",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_card_payment",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_extra_children",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_own_animator",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_own_cake",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_own_cake_fee",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_own_food_and_drinks",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_own_food_and_drinks_fee",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "venue_party",
                table: "providers");
        }
    }
}
