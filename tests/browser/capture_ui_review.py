from __future__ import annotations

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("ALLERGENOPS_BASE_URL", "http://127.0.0.1:4173")
OUTPUT = Path(os.environ.get("ALLERGENOPS_SCREENSHOT_DIR", "artifacts/ui-review"))
ROUTES = [
    ("overview", "#/overview"),
    ("ingredients", "#/ingredients"),
    ("recipes", "#/recipes"),
    ("reviews", "#/reviews"),
    ("cross-contact", "#/cross-contact"),
    ("exports", "#/exports"),
    ("data", "#/data"),
    ("settings", "#/settings"),
]


def wait_until_ready(page) -> None:
    page.locator("main#main-content").wait_for(state="visible")
    page.get_by_role("navigation", name="Main navigation").wait_for(state="visible")
    page.wait_for_function(
        "() => !document.querySelector('main#main-content')?.innerText.includes('Loading local records')",
        timeout=15_000,
    )


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    failures: list[str] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(
            viewport={"width": 1440, "height": 1000},
            device_scale_factor=1,
            color_scheme="light",
            reduced_motion="reduce",
        )
        page = context.new_page()
        page.on("pageerror", lambda error: failures.append(str(error)))
        response = page.goto(BASE_URL, wait_until="networkidle")
        assert response and response.status == 200, "Production preview did not return HTTP 200."
        wait_until_ready(page)

        for name, route in ROUTES:
            page.locator(f'nav[aria-label="Main navigation"] a[href="{route}"]').click()
            page.wait_for_url(f"**{route}")
            wait_until_ready(page)
            page.screenshot(
                path=str(OUTPUT / f"{name}-desktop.png"),
                full_page=True,
                animations="disabled",
            )

        # Capture the overview at a common narrow mobile viewport as a separate layout review.
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE_URL}/" + "#/overview", wait_until="networkidle")
        wait_until_ready(page)
        page.screenshot(
            path=str(OUTPUT / "overview-mobile-390.png"),
            full_page=True,
            animations="disabled",
        )

        context.close()
        browser.close()

    if failures:
        raise AssertionError("Uncaught browser exceptions: " + " | ".join(failures))
    expected = len(ROUTES) + 1
    actual = len(list(OUTPUT.glob("*.png")))
    assert actual == expected, f"Expected {expected} screenshots, generated {actual}."
    print(f"Generated {actual} UI review screenshots in {OUTPUT}.")


if __name__ == "__main__":
    main()
