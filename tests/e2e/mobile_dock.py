"""Phones: the writing dock and both buttons stay on screen; writing and continuing both work.

Usage: python3 tests/e2e/mobile_dock.py [base_url] [screenshot_dir]
"""
import os, re, sys, time
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'test-results/mobile'
os.makedirs(OUT, exist_ok=True)
CHROME = os.environ.get('CHROME_PATH')

def inside(page, locator, what):
    box = locator.bounding_box()
    vh = page.viewport_size['height']
    assert box and box['y'] >= 0 and box['y'] + box['height'] <= vh + 0.5, f'{what} is off screen: {box} (viewport {vh})'

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
    # iPhone 14 with Safari's toolbars showing (≈664 px of page), and an iPhone SE.
    for w, h, name in ((390, 664, 'iphone14'), (375, 548, 'iphone-se')):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True, device_scale_factor=2)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(BASE)
        page.get_by_role('button', name='Begin a New Story').click()
        page.get_by_role('radio', name=re.compile('Ashfall')).click()
        page.get_by_label('Your name').fill('Dean')
        page.get_by_role('button', name='Create the Book').click()
        page.get_by_role('radio', name=re.compile('^Dean')).click()
        page.get_by_role('button', name='Open the Book').click()
        page.wait_for_selector('#ribbon-prompt', timeout=60000)
        time.sleep(0.6)
        write_btn = page.get_by_role('button', name='Write your own')
        cont_btn = page.get_by_role('button', name='Let the Story Master continue')
        inside(page, write_btn, 'Write your own')
        inside(page, cont_btn, 'Let the Story Master continue')
        inside(page, page.locator('.book__block'), 'the book')
        page.screenshot(path=f'{OUT}/{name}-1-dock.png')

        # Write: the textarea opens in the dock with "Add to the story" on screen.
        write_btn.click()
        expect(page.locator('#ribbon-text')).to_be_focused()
        add_btn = page.get_by_role('button', name='Add to the story')
        inside(page, add_btn, 'Add to the story')
        page.fill('#ribbon-text', 'I pack the summons in oilcloth and set off for the Academy.')
        page.screenshot(path=f'{OUT}/{name}-2-writing.png')
        add_btn.click()
        page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)
        page.wait_for_selector('#ribbon-prompt', timeout=60000)
        time.sleep(0.4)
        inside(page, page.get_by_role('button', name='Let the Story Master continue'), 'Let the Story Master continue (2nd)')

        # Continue: leave the moment to the Story Master.
        before = page.locator('.pager__count').inner_text()
        page.get_by_role('button', name='Let the Story Master continue').click()
        page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)
        page.wait_for_selector('#ribbon-prompt', timeout=60000)
        time.sleep(0.4)
        page.screenshot(path=f'{OUT}/{name}-3-after-continue.png')
        print(f'  {name}: pages {before} -> {page.locator(".pager__count").inner_text()}')
        assert not errors, errors
        ctx.close()
    print('MOBILE DOCK CHECKS PASSED')
    browser.close()
