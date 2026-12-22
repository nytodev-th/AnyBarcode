const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => console.error(e));
    p.on("console", (m) => console.log(m.text().slice(0, 160)));
    await p.goto(
      require("url").pathToFileURL(require("path").resolve("web/index.html"))
        .href,
    );
    const click = (s) => p.click("#" + s),
      go = (s) => p.click("[data-page=" + s + "]");
    await click("useFormat");
    await click("sampleBatch");
    await click("generate");

    await p.selectOption("#fileType", "PNG");
    await p.selectOption("#scope", "Selected rows");
    await p.check("#grid tbody input");
    const dl = async () => {
      const pending = p.waitForEvent("download");
      await click("download");
      return (await pending).path();
    };
    const img = await dl();
    await go("reader");
    await p.selectOption("#scanFormat", "Current draft");
    await p.setInputFiles("#imageFile", {
      name: "test.png",
      mimeType: "image/png",
      buffer: require("fs").readFileSync(img),
    });
    await p.waitForSelector("#grid tbody input");
    assert.match(await p.innerText("#grid"), /ITEM001.*Valid/s);
    await click("demo");
    await click("dedup");
    assert.equal(await p.locator("#grid tbody input").count(), 2);
    await p.reload();
    await go("history");
    await p.waitForSelector("#grid tbody input");
    assert.equal(await p.locator("#grid tbody input").count(), 7);
    await p.selectOption("#fileType", "Excel");
    const excel = await dl();
    await go("generator");
    await p.setInputFiles("#sheet", {
      name: "batch.xlsx",
      mimeType: "application/octet-stream",
      buffer: require("fs").readFileSync(excel),
    });
    await p.waitForFunction(
      () =>
        document.querySelector("#genContent").value.split("\n").length === 7,
    );
    await p.selectOption("#genFormat", "Raw content");
    await p.selectOption("#genType", "CODE_39");
    await p.fill("#genContent", "LOT-123");
    await click("generate");
    await p.fill("#query", "LOT-123");
    await p.selectOption("#fileType", "PNG");
    const code = await dl();
    await go("reader");
    await p.setInputFiles("#imageFile", {
      name: "code.png",
      mimeType: "image/png",
      buffer: require("fs").readFileSync(code),
    });
    await p.waitForSelector("#grid tbody input");
    assert.match(await p.innerText("#grid"), /LOT-123.*Code 39/s);
    await click("lang");
    await click("theme");
    await p.setViewportSize({ width: 390, height: 844 });
    for (const page of ["generator", "reader", "history", "designer"]) {
      await go(page);
      console.log(
        page,
        await p.evaluate(() => document.documentElement.scrollWidth),
      );
    }
    console.log("PASS all");
  } finally {
    await b.close();
  }
})();
