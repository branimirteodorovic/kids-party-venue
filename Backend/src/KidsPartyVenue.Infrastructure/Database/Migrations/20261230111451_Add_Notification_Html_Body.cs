using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Add_Notification_Html_Body : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "html_body",
                table: "notifications",
                type: "text",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_notifications_html_body_until_sent",
                table: "notifications",
                sql: "html_body IS NULL OR sent_at_utc IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_notifications_html_body_until_sent",
                table: "notifications");

            migrationBuilder.DropColumn(
                name: "html_body",
                table: "notifications");
        }
    }
}
