/** The part gets a square with the same area as all the sizes together. SizeListMenu is in CombinedLnm.js */
class AreaMenu extends SizeListMenu {

    get columns() {return [{key: "width", label: "Width (mm)"}, {key: "height", label: "Height (mm)"}, {key: "qty", label: "Qty", value: "1"}];}

    get pageTitle() {return "Area";}

    calculate(rows) {
        const sqm = rows.reduce((total, row) => total + (row.width / 1000) * (row.height / 1000) * row.qty, 0);
        const side = (Math.sqrt(sqm) * 1000).toFixed(2);
        const square = side + "mm x " + side + "mm";
        return {
            side,
            headline: sqm.toFixed(2) + " m²",
            detail: square,
            partText: "Stats\n" + sqm.toFixed(2) + "m²\n" + square + "\n\n" + rows.map(row => "x" + row.qty + " @ " + row.width + "mm x " + row.height + "mm\n").join("")
        };
    }

    async setPartSize(productNo, partNo, {side}) {
        await setPartWidth(productNo, partNo, side);
        await setPartHeight(productNo, partNo, side);
    }
}
