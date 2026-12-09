from __future__ import annotations

import os
import re
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("ALLERGENOPS_BASE_URL", "http://127.0.0.1:4173")
EXPECTED_STORES = {
    "ingredientRevisions",
    "recipeRevisions",
    "auditEvents",
    "crossContactRevisions",
    "metadata",
}


def wait_for_application(page) -> None:
    page.locator("main#main-content").wait_for(state="visible")
    page.get_by_role("navigation", name="Main navigation").wait_for(state="visible")
    page.wait_for_function(
        "() => !document.querySelector('main#main-content')?.innerText.includes('Loading local records')",
        timeout=15_000,
    )


def main() -> None:
    browser_errors: list[str] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={"width": 1365, "height": 900})
        page = context.new_page()
        page.on("pageerror", lambda error: browser_errors.append(str(error)))

        response = page.goto(BASE_URL, wait_until="networkidle")
        assert response and response.status == 200, "Production preview did not return HTTP 200."
        wait_for_application(page)
        assert page.title() == "AllergenOps"
        assert page.get_by_role("heading", name="Operational overview").is_visible()

        stores = page.evaluate(
            """() => new Promise((resolve, reject) => {
              const request = indexedDB.open('allergenops');
              request.onsuccess = () => {
                const names = Array.from(request.result.objectStoreNames);
                request.result.close();
                resolve(names);
              };
              request.onerror = () => reject(request.error);
            })"""
        )
        missing_stores = EXPECTED_STORES.difference(stores)
        assert not missing_stores, f"IndexedDB stores missing: {sorted(missing_stores)}"

        navigation = page.locator('nav[aria-label="Main navigation"]')
        nav_links = navigation.locator("a")
        routes = nav_links.evaluate_all(
            "links => links.map(link => ({href: link.getAttribute('href'), label: link.innerText.trim()}))"
        )
        assert len(routes) == 8, f"Expected 8 workspace navigation destinations, got {len(routes)}."
        for route in routes:
            page.locator(f'nav[aria-label="Main navigation"] a[href="{route["href"]}"]').click()
            page.wait_for_url(re.compile(re.escape(route["href"]) + r"$"))
            wait_for_application(page)
            active = page.locator(f'nav[aria-label="Main navigation"] a[href="{route["href"]}"]')
            assert active.get_attribute("aria-current") == "page", (
                f"Navigation state did not update for {route['label']}."
            )
            assert page.locator("main#main-content h1").count() >= 1, (
                f"Route {route['label']} did not render a page heading."
            )

        # Exercise persisted presentation preferences and the default start route.
        page.get_by_label("Information density").select_option("compact")
        page.get_by_label("Default opening page").select_option("recipes")
        page.goto(BASE_URL, wait_until="networkidle")
        wait_for_application(page)
        assert page.get_by_role("heading", name="Recipe register").is_visible() or page.get_by_role(
            "heading", name="Recipes"
        ).is_visible(), "Saved default opening page was not applied."
        assert page.locator(".app-frame").get_attribute("data-density") == "compact"

        # Check that the shell fits a narrow mobile viewport without horizontal page overflow.
        page.set_viewport_size({"width": 375, "height": 812})
        page.wait_for_timeout(150)
        dimensions = page.evaluate(
            "() => ({viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth})"
        )
        assert dimensions["content"] <= dimensions["viewport"] + 1, (
            f"Horizontal page overflow at 375px: {dimensions}."
        )

        assert not browser_errors, "Uncaught browser exceptions: " + " | ".join(browser_errors)
        context.close()
        browser.close()
    print("Browser smoke tests passed: startup, IndexedDB schema, 8 routes, saved settings, mobile overflow, no uncaught exceptions.")


if __name__ == "__main__":
    main()
