using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Add_Search_Log : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "search_log_entries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    search_id = table.Column<Guid>(type: "uuid", nullable: false),
                    searched_at_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    city_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    district_ids = table.Column<Guid[]>(type: "uuid[]", nullable: false),
                    amenity_ids = table.Column<Guid[]>(type: "uuid[]", nullable: false),
                    ages = table.Column<string[]>(type: "text[]", nullable: false),
                    children = table.Column<int>(type: "integer", nullable: true),
                    adults = table.Column<int>(type: "integer", nullable: true),
                    own_cake = table.Column<bool>(type: "boolean", nullable: false),
                    own_food = table.Column<bool>(type: "boolean", nullable: false),
                    price_per_child_from = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    price_per_child_to = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    budget = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    has_text = table.Column<bool>(type: "boolean", nullable: false),
                    language = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    result_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_search_log_entries", x => x.id);
                    table.CheckConstraint("ck_search_log_entries_result_count", "result_count >= 0");
                    table.ForeignKey(
                        name: "fk_search_log_entries_cities_city_id",
                        column: x => x.city_id,
                        principalTable: "cities",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_search_log_entries_city_id",
                table: "search_log_entries",
                column: "city_id");

            migrationBuilder.CreateIndex(
                name: "ix_search_log_entries_search_id",
                table: "search_log_entries",
                column: "search_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_search_log_entries_searched_at_utc",
                table: "search_log_entries",
                column: "searched_at_utc");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "search_log_entries");
        }
    }
}
