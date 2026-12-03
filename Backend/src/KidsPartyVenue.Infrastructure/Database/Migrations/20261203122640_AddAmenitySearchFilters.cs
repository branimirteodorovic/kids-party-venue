using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddAmenitySearchFilters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "is_search_filter",
                table: "amenities",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c585e4588a18"),
                columns: new[] { "is_search_filter", "sort_order" },
                values: new object[] { true, 2 });

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c5865d500eb1"),
                columns: new[] { "is_search_filter", "sort_order" },
                values: new object[] { true, 3 });

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58760a30118"),
                column: "sort_order",
                value: 14);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58804ab5580"),
                columns: new[] { "is_search_filter", "sort_order" },
                values: new object[] { true, 1 });

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c589ec244a62"),
                column: "sort_order",
                value: 9);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58afd9c21d4"),
                column: "sort_order",
                value: 15);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58bfd4b59c2"),
                column: "is_search_filter",
                value: true);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-560179ad2912"),
                column: "sort_order",
                value: 16);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5602e6767e12"),
                column: "sort_order",
                value: 10);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5603cd0d8972"),
                column: "sort_order",
                value: 11);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5604c3f275c6"),
                column: "sort_order",
                value: 17);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-56053d1817c0"),
                column: "sort_order",
                value: 18);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-56062fde9c2e"),
                column: "sort_order",
                value: 19);

            migrationBuilder.InsertData(
                table: "amenities",
                columns: new[] { "id", "is_search_filter", "slug", "sort_order", "name_en", "name_ru", "name_sr" },
                values: new object[,]
                {
                    { new Guid("01a23bdd-28a8-78aa-a4b0-d996c91428fc"), true, "nepusacki-prostor", 4, "Non-smoking", "Для некурящих", "Nepušački prostor" },
                    { new Guid("01a23bdd-28b5-7d72-8e35-057253eb32be"), true, "odvojena-pusacka-zona", 5, "Separate smoking area", "Отдельная зона для курения", "Odvojena pušačka zona" },
                    { new Guid("01a23bdd-28b6-7a4c-978f-82579e054bf8"), true, "prostor-za-dojenje", 8, "Nursing room", "Комната для кормления", "Prostor za dojenje" },
                    { new Guid("01a23bdd-28b6-7bae-aff4-9eea22f88c31"), true, "poseban-prostor-za-roditelje", 6, "Separate room for parents", "Отдельное помещение для родителей", "Poseban prostor za roditelje" }
                });

            migrationBuilder.InsertData(
                table: "amenities",
                columns: new[] { "id", "slug", "sort_order", "name_en", "name_ru", "name_sr" },
                values: new object[,]
                {
                    { new Guid("01a23bdd-28b6-7d9d-a069-4d993f2f57fc"), "hrana-ukljucena", 13, "Food included", "Еда включена", "Hrana uključena" },
                    { new Guid("01a23bdd-28b7-75b9-9499-1ed009cf1bb9"), "animator-u-ceni", 12, "Animator included", "Аниматор включён в стоимость", "Animator u ceni" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28a8-78aa-a4b0-d996c91428fc"));

            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28b5-7d72-8e35-057253eb32be"));

            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28b6-7a4c-978f-82579e054bf8"));

            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28b6-7bae-aff4-9eea22f88c31"));

            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28b6-7d9d-a069-4d993f2f57fc"));

            migrationBuilder.DeleteData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a23bdd-28b7-75b9-9499-1ed009cf1bb9"));

            migrationBuilder.DropColumn(
                name: "is_search_filter",
                table: "amenities");

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c585e4588a18"),
                column: "sort_order",
                value: 1);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c5865d500eb1"),
                column: "sort_order",
                value: 2);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58760a30118"),
                column: "sort_order",
                value: 3);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58804ab5580"),
                column: "sort_order",
                value: 4);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c589ec244a62"),
                column: "sort_order",
                value: 5);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b30-722c-9614-c58afd9c21d4"),
                column: "sort_order",
                value: 6);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-560179ad2912"),
                column: "sort_order",
                value: 8);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5602e6767e12"),
                column: "sort_order",
                value: 9);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5603cd0d8972"),
                column: "sort_order",
                value: 10);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-5604c3f275c6"),
                column: "sort_order",
                value: 11);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-56053d1817c0"),
                column: "sort_order",
                value: 12);

            migrationBuilder.UpdateData(
                table: "amenities",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b31-7634-a272-56062fde9c2e"),
                column: "sort_order",
                value: 13);
        }
    }
}
