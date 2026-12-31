using Microsoft.EntityFrameworkCore.Migrations;
using NpgsqlTypes;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Add_Provider_Search_Vector : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<NpgsqlTsVector>(
                name: "search_vector",
                table: "providers",
                type: "tsvector",
                nullable: true,
                computedColumnSql: "setweight(to_tsvector('simple', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(name), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')) || '_:1'::tsvector || to_tsvector('serbian', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(name), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')), 'A') || '_:1'::tsvector || setweight(to_tsvector('simple', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(coalesce(area_label, '')), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')) || '_:1'::tsvector || to_tsvector('serbian', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(coalesce(area_label, '')), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')), 'B') || '_:1'::tsvector || setweight(to_tsvector('simple', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(coalesce(description, '')), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')) || '_:1'::tsvector || to_tsvector('serbian', replace(regexp_replace(normalize(replace(replace(replace(replace(replace(replace(replace(translate(lower(coalesce(description, '')), 'абвгдђежзијклмнопрстћуфхцчшйыэđъь''’', 'abvgddezzijklmnoprstcufhccsjied'), 'љ', 'lj'), 'њ', 'nj'), 'џ', 'dz'), 'я', 'ja'), 'ю', 'ju'), 'ё', 'jo'), 'щ', 'sc'), NFKD), '[\\u0300-\\u036f]', '', 'g'), 'dj', 'd')), 'C')",
                stored: true);

            migrationBuilder.CreateIndex(
                name: "ix_providers_search_vector",
                table: "providers",
                column: "search_vector")
                .Annotation("Npgsql:IndexMethod", "gin");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_providers_search_vector",
                table: "providers");

            migrationBuilder.DropColumn(
                name: "search_vector",
                table: "providers");
        }
    }
}
