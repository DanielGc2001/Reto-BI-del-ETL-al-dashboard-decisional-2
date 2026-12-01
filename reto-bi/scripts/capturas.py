"""
capturas.py · Genera las capturas de pantalla del dashboard en screenshots/ (opcional).

Requisitos:  pip install playwright   y   playwright install chromium
Uso (con la aplicación en http://localhost:8000):  python scripts/capturas.py [--url http://localhost:8000]
"""
import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

S = Path(__file__).resolve().parents[1] / "screenshots"


async def main(url):
    S.mkdir(exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        await pg.goto(url, wait_until="networkidle")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=S / "01_vista_general.png")
        await pg.screenshot(path=S / "00_pagina_completa.png", full_page=True)

        await pg.get_by_role("radio", name="E2 · Cambio que altera").first.click()
        await pg.get_by_role("group", name="Región").get_by_role("button").first.click()
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=S / "02_filtros.png")

        await pg.locator("#detalle tbody tr").first.click()
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=S / "05_detalle_destino.png")
        await pg.keyboard.press("Escape")

        await pg.get_by_role("searchbox").fill("zzzz")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("window.scrollTo(0, 0)")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=S / "07_sin_resultados.png")
        await pg.get_by_role("button", name="↺ Restablecer").click()
        await pg.wait_for_timeout(1500)

        esc = pg.locator("#escenarios")
        await esc.get_by_role("radio", name="E3 · Duplicado que conserva").click()
        await pg.wait_for_timeout(1200)
        await esc.screenshot(path=S / "03_escenarios_e3.png")
        await esc.get_by_role("radio", name="E2 · Cambio que altera").click()
        await pg.wait_for_timeout(1200)
        await esc.screenshot(path=S / "03_escenarios_e2.png")

        sim = pg.locator("#simulador")
        rangos = sim.locator("input[type=range]")
        await rangos.nth(0).fill("16")
        await rangos.nth(2).fill("3")
        await pg.wait_for_timeout(1500)
        await sim.screenshot(path=S / "04_simulador.png")
        # la barra de filtros fija taparía el título de la sección
        await pg.evaluate("document.querySelectorAll('*').forEach(e => { if (getComputedStyle(e).position === 'sticky') e.style.position = 'static' })")
        await pg.locator("#hallazgos").screenshot(path=S / "06_hallazgos.png")

        m = await b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await m.goto(url, wait_until="networkidle")
        await m.wait_for_timeout(1500)
        await m.screenshot(path=S / "08_movil.png")
        await b.close()
    print("Capturas guardadas en", S)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:8000")
    asyncio.run(main(ap.parse_args().url))
