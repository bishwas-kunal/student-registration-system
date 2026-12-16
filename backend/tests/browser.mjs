import { chromium } from '../../frontend/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';

export async function browserChecks({base, env, password, connection, suffix}) {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    const click = name => page.getByRole('button',{name,exact:true}).first().click();
    const fill = (name,value) => page.getByLabel(name,{exact:true}).fill(value);
    const email = 'browser-'+suffix+'@example.test';
    await page.route('**/api/courses',route=>route.fulfill({json:[]}));
    await page.goto(base+'/#courses');
    await page.getByText('No courses available.').waitFor();
    await page.unroute('**/api/courses');
    await page.goto(base);
    await page.setViewportSize({width:375,height:850});
    await page.route('**/api/courses',async route=>{await new Promise(resolve=>setTimeout(resolve,400));await route.continue()});
    await page.getByRole('button',{name:'Explore courses'}).focus();
    await page.keyboard.press('Enter');
    await page.getByText('Loading courses…').waitFor();
    await page.getByLabel('Department',{exact:true}).selectOption('Test Science');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'catalogue fits mobile');
    assert.equal(await page.locator('main li').count(),1);
    await click('Apply for Pilot Course B');
    await click('Create account');
    assert.ok(await page.locator('input:invalid').count());
    await fill('Full name','Browser Student');
    await fill('Email',email);
    await fill('Password',password);
    await click('Create account');
    await page.getByRole('heading',{name:'Student login'}).waitFor();
    await fill('Email',email);
    await fill('Password',password);
    await click('Sign in');
    assert.equal(await page.getByLabel('Course',{exact:true}).locator('option:checked').innerText(),'Pilot Course B — Test Science');
    await fill('Phone','9876543210');
    await click('Save draft');
    await page.getByText('Draft saved.').waitFor();
    await click('Sign out');
    await click('Student login');
    await fill('Email',email);
    await fill('Password',password);
    await click('Sign in');
    await click('Continue draft');
    assert.equal(await page.getByLabel('Phone').inputValue(),'9876543210');
    await page.getByLabel('Course',{exact:true}).selectOption({index:2});
    await fill('Phone','9876543210');
    await fill('Date of birth','2000-01-01');
    await page.getByLabel('Gender').selectOption('Other');
    await fill('Qualification','Graduate');
    await fill('Address','QA address');
    await click('Review application');
    await page.route('**/api/registration',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Temporary test outage'})}),{times:1});
    await click('Submit application');
    await page.getByText('Temporary test outage').waitFor();
    await click('Edit details');
    assert.equal(await page.getByLabel('Address').inputValue(),'QA address');
    await click('Review application');
    await click('Submit application');
    await page.getByRole('heading',{name:'Submission receipt'}).waitFor();
    await page.evaluate(()=>{window.print=()=>{document.body.dataset.printRequested='yes'}});
    await click('Print receipt');
    assert.equal(await page.locator('body').getAttribute('data-print-requested'),'yes');
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.mast').isVisible(),false);
    assert.ok((await page.pdf()).length>1000);
    await page.emulateMedia({media:'screen'});
    await page.getByText('pending',{exact:true}).waitFor();
    await page.reload();
    await page.getByText('pending',{exact:true}).waitFor();
    await click('My profile');
    await page.getByText(email,{exact:true}).waitFor();
    await click('Sign out');
    await page.getByRole('button',{name:'Get started'}).waitFor();
    assert.equal((await page.request.get(base+'/api/auth/me')).status(),401);
    await click('Admin login');
    await fill('Email',env.ADMIN_EMAIL);
    await fill('Password',password);
    await click('Sign in');
    await page.locator('details').first().waitFor();
    const [[row]]=await connection.execute('SELECT r.id,r.course_id FROM registrations r JOIN users u ON r.user_id=u.id WHERE u.email=?',[email]);
    await fill('Cycle name','Test cycle');
    await fill('Opening date','2020-01-01');
    await fill('Closing date','2099-12-31');
    await fill('Timezone','Asia/Kolkata');
    await click('Save admission cycle');
    await page.getByText('Test cycle · Open').waitFor();
    await page.getByLabel('Oldest pending first').check();
    assert.equal(await page.getByLabel('Filter by status').inputValue(),'pending');
    await page.getByLabel('Oldest pending first').uncheck();
    await page.getByLabel('Filter by status').selectOption('');
    const verifyCounts=async()=>{
      const [groups]=await connection.query('SELECT status,COUNT(*) AS n FROM registrations GROUP BY status');
      for(const label of ['total','pending','approved','rejected']){
        const expected=label==='total'?groups.reduce((n,r)=>n+r.n,0):groups.find(r=>r.status===label)?.n||0;
        assert.equal(Number(await page.locator('p.capitalize').filter({hasText:label}).locator('..').locator('p').last().innerText()),expected);
      }
    };
    await verifyCounts();
    for(const query of ['Browser Student',email,String(row.id)]){
      await fill('Search applications',query);
      assert.equal(await page.locator('details').count(),1);
    }
    await page.getByLabel('Filter by course').selectOption(String(row.course_id));
    await page.getByLabel('Filter by status').selectOption('pending');
    assert.equal(await page.locator('details').count(),1);
    await page.getByLabel('Filter by status').selectOption('rejected');
    await page.getByText('No applications found.').waitFor();
    await page.getByLabel('Filter by status').selectOption('');
    await page.locator('summary').click();
    await page.getByText('Address: QA address').waitFor();
    for(const width of [375,768,1280]){
      await page.setViewportSize({width,height:850});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width);
    }
    page.on('dialog',dialog=>dialog.accept(dialog.type()==='prompt'?'QA review':undefined));
    await click('Approve');
    await page.locator('summary').filter({hasText:'approved'}).waitFor();
    await verifyCounts();
    await click('Reject');
    await page.locator('summary').filter({hasText:'rejected'}).waitFor();
    await verifyCounts();
    await click('Sign out');
    await click('Student login');
    await fill('Email',email);
    await fill('Password',password);
    await click('Sign in');
    await page.getByText('rejected',{exact:true}).waitFor();
    await click('Read decision');
    await page.getByText('Remarks: QA review').waitFor();
    assert.equal(await page.locator('.history li').count(),2);
  } finally { await browser.close(); }
}





