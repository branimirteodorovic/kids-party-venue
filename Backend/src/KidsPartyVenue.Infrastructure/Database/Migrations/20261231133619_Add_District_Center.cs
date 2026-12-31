using System;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;

#nullable disable

namespace KidsPartyVenue.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class Add_District_Center : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Point>(
                name: "center",
                table: "districts",
                type: "geography (Point, 4326)",
                nullable: true);

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77eb260fee2d"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.848 45.2566)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77ec1bdd37cf"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.842 45.23733)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77ed1140406d"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.833 45.2458)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77eef1a0180e"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.78541 45.23664)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77ef9aaba0b1"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.80723 45.23922)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2c-709e-8706-77f0eae90268"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.81467 45.26017)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39c61220dc37"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.79806 45.25139)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39c75f3ed123"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.79989 45.24781)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39c8c6aac9fa"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.84666 45.26305)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39c96e0e8d4a"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.8361 45.2691)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39ca5d0bad5f"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.8363 45.2588)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39cb429281a5"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.82285 45.29312)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39cce766e02a"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.78178 45.27684)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2d-71c2-9405-39cd004d2f5e"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.80185 45.26979)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15ce1515b936"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.88063 45.24497)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15cfdf9d2598"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.8431 45.223)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d0ca9d5bf4"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.76083 45.25333)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d19f7a2e06"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.70644 45.23735)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d2e480ce72"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.9419 45.3042)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d377155d9b"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.9939 45.2814)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d4a1098a85"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (20.0217 45.2278)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d5d06de373"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.80522 45.21156)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d6627ae33f"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.89472 45.19111)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d726a24676"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.7439 45.2931)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d84cc3dc5f"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.72725 45.34784)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15d9ef412867"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.7978 45.3669)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15da0d3eaab9"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.6983 45.4139)"));

            migrationBuilder.UpdateData(
                table: "districts",
                keyColumn: "id",
                keyValue: new Guid("01a19263-5b2e-773b-8d54-15db63de12df"),
                column: "center",
                value: (NetTopologySuite.Geometries.Point)new NetTopologySuite.IO.WKTReader().Read("SRID=4326;POINT (19.6231 45.2367)"));

            migrationBuilder.CreateIndex(
                name: "ix_districts_center",
                table: "districts",
                column: "center")
                .Annotation("Npgsql:IndexMethod", "gist");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_districts_center",
                table: "districts");

            migrationBuilder.DropColumn(
                name: "center",
                table: "districts");
        }
    }
}
