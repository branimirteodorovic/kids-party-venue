using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Require_District_Center : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<Point>(
                name: "center",
                table: "districts",
                type: "geography (Point, 4326)",
                nullable: false,
                oldClrType: typeof(Point),
                oldType: "geography (Point, 4326)",
                oldNullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<Point>(
                name: "center",
                table: "districts",
                type: "geography (Point, 4326)",
                nullable: true,
                oldClrType: typeof(Point),
                oldType: "geography (Point, 4326)");
        }
    }
}
