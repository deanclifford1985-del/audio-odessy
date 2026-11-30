"""Two browsers start an Ashfall book through the real UI: story picker, lobby, separate openings, a turn each.

Usage:  python3 tests/e2e/ashfall_browsers.py [base_url] [screenshot_dir]
"""
import os, re, sys, time
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'test-results/ashfall'
os.makedirs(OUT, exist_ok=True)
CHROME = os.environ.get('CHROME_PATH')


def shot(page, name):
    page.screenshot(path=f'{OUT}/{name}.png')
    print('  screenshot', name)


def wait_for_ribbon(page, timeout=60000):
    page.wait_for_selector('#ribbon-prompt', timeout=timeout)


def book_text(page):
    skip = page.get_by_role('button', name='Show all text')
    if skip.count():
        skip.first.click()
        time.sleep(0.2)
    return page.locator('.flow').inner_text()


def write(page, text):
    wait_for_ribbon(page)
    own = page.get_by_role('button', name='Write your own')  # phones: the dock opens the textarea on demand
    if own.count():
        own.click()
    page.fill('#ribbon-text', text)
    page.get_by_role('button', name=re.compile('Add to the story')).click()
    page.wait_for_selector('#ribbon-prompt', state='detached', timeout=15000)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
    dean = browser.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    tracy = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2).new_page()
    errors = []
    for pg, who in ((dean, 'dean'), (tracy, 'tracy')):
        pg.on('pageerror', lambda e, who=who: errors.append(f'{who}: {e}'))

    print('1. Dean picks Ashfall on the New Story page')
    dean.goto(BASE)
    dean.get_by_role('button', name='Begin a New Story').click()
    expect(dean.get_by_role('radio', name='After the Silence')).to_have_attribute('aria-checked', 'true')
    dean.get_by_role('radio', name=re.compile('Ashfall')).click()
    expect(dean.get_by_label('Title of your book')).to_have_value('Ashfall: The Forgotten Lineage')
    expect(dean.locator('.scenario__text').first).to_contain_text('Come alone. Do not be followed.')
    expect(dean.get_by_role('radio', name='3')).to_have_count(0)  # two fixed slots
    expect(dean.locator('.field__hint')).to_contain_text('Arrival Steward')
    dean.get_by_label('Your name').fill('Dean')
    time.sleep(0.6)
    shot(dean, '01-new-story-ashfall')
    dean.get_by_role('button', name='Create the Book').click()
    dean.wait_for_selector('.accesscode__code')
    code = dean.locator('.accesscode__code').inner_text().strip()

    print('2. Tracy joins with the code and takes her seat')
    tracy.goto(BASE)
    tracy.get_by_role('button', name='Join a Story').click()
    tracy.get_by_label('Access code').fill(code)
    tracy.get_by_label('Your name').fill('Tracy')
    tracy.get_by_role('button', name='Take My Seat').click()
    tracy.wait_for_selector('text=Choose who you will be')
    expect(tracy.locator('.charcard')).to_have_count(2)
    expect(tracy.get_by_role('radio', name=re.compile('^Tracy'))).to_contain_text('Arrival Steward')
    tracy.get_by_role('radio', name=re.compile('^Tracy')).click()
    dean.get_by_role('radio', name=re.compile('^Dean')).click()
    expect(dean.get_by_role('radio', name=re.compile('^Tracy'))).to_be_disabled(timeout=8000)
    time.sleep(0.6)
    shot(dean, '02-lobby-desktop')
    shot(tracy, '03-lobby-mobile')
    dean.get_by_role('button', name='Open the Book').click()

    print('3. Separate openings: Dean before the summons, Tracy three days before')
    dean.wait_for_selector('.reader', timeout=10000)
    time.sleep(1.2)
    shot(dean, '04-opening-live')
    wait_for_ribbon(dean)
    tracy.wait_for_selector('.reader', timeout=15000)
    wait_for_ribbon(tracy)
    d_text, t_text = book_text(dean), book_text(tracy)
    assert 'Come alone. Do not be followed.' in d_text, d_text[:400]
    assert 'register' in t_text and 'Reserved' in t_text, t_text[:400]
    assert 'east passage' not in d_text, 'POV leak: Tracy opening visible to Dean'
    assert 'rider' not in t_text, 'POV leak: Dean opening visible to Tracy'
    print('   Dean moment:', dean.locator('.ribbon__framing').inner_text())
    print('   Tracy moment:', tracy.locator('.ribbon__framing').inner_text())
    shot(dean, '05-dean-reader')
    shot(tracy, '06-tracy-reader')

    print('4. Each writes casually; the Story Master sets it as prose and carries on')
    write(dean, 'I pack bread, my knife and the summons in oilcloth and set off toward the Academy at first light.')
    write(tracy, 'I air out the reserved room, light the lamp and set out fresh bread.')
    wait_for_ribbon(dean)
    wait_for_ribbon(tracy)
    d_text, t_text = book_text(dean), book_text(tracy)
    assert 'Dean packed bread' in d_text, 'reader passage not set as prose'
    assert 'Tracy aired out the reserved room' in t_text
    assert 'Tracy aired' not in d_text and 'Dean packed' not in t_text
    time.sleep(0.6)
    shot(dean, '07-dean-after-turn')
    shot(tracy, '08-tracy-after-turn')

    print('5. The Library shows the Ashfall cover')
    dean.goto(BASE)
    dean.get_by_role('button', name='The Library').click()
    dean.wait_for_selector('.bookcover')
    time.sleep(0.8)
    shot(dean, '09-library')
    style = dean.locator('.bookcover__art').first.get_attribute('style') or ''
    assert 'ashfall-cover' in style, style

    assert not errors, errors
    print('ASHFALL BROWSER CHECKS PASSED')
    browser.close()
