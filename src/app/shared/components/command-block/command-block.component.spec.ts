import { TestBed } from '@angular/core/testing';
import { CommandBlockComponent } from './command-block.component';

describe('CommandBlockComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommandBlockComponent],
    }).compileComponents();
  });

  it('renders the command text and updates copy button state on click', async () => {
    const fixture = TestBed.createComponent(CommandBlockComponent);
    fixture.componentRef.setInput('command', 'sudo systemctl reload odoo17');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('code')?.textContent).toContain('sudo systemctl reload odoo17');

    const btn = el.querySelector('.cmd__btn') as HTMLButtonElement;
    expect(btn.textContent?.trim()).toBe('Copiar');

    await fixture.componentInstance.copy();
    fixture.detectChanges();

    expect(fixture.componentInstance.copied()).toBeTrue();
    expect(btn.textContent?.trim()).toBe('Copiado ✓');
  });
});
