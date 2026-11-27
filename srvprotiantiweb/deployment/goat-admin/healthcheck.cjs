fetch("http://127.0.0.1:17922/api/resources/version", {
  signal: AbortSignal.timeout(4000),
})
  .then(async (response) => {
    if (!response.ok) throw Error("metadata unavailable");
    const data = await response.json();
    const format = data.fixedNostalgia?.formats?.goat;
    if (
      data.schemaVersion !== 1 ||
      data.fixedNostalgia?.schemaVersion !== 1 ||
      data.fixedNostalgia?.lock?.sha256 !==
        "0539ea6faa04ccbe934a5a938dcb4ea96d6c737200581fefed918a2826fe2a1f" ||
      format?.lflist?.hash !== 2979475014 ||
      !format ||
      format.cardPool?.count !== 1740 ||
      format.cardPool?.cardIdsSha256 !==
        "19113888697a2d780c231877adb76475225b283fd425692bdd7d66952a6c49af" ||
      format.lflist?.sha256 !==
        "09c792196c54ec6c93df5d067f000d42f59174b2c666253c3347a37a924b37ea"
    )
      throw Error("GOAT resource identity differs");
  })
  .catch((error) => {
    process.stderr.write(error.message + "\n");
    process.exitCode = 1;
  });
