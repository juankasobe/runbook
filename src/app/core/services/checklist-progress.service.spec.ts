import { TestBed } from '@angular/core/testing';
import { ChecklistProgressService } from './checklist-progress.service';

const CHECKLIST_KEY = 'runbook:checklist:v1';

describe('ChecklistProgressService', () => {
  beforeEach(() => {
    localStorage.removeItem(CHECKLIST_KEY);
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem(CHECKLIST_KEY);
  });

  it('toggles steps, persists to localStorage, and resets progress', () => {
    const service = TestBed.inject(ChecklistProgressService);

    service.toggleStep('rb-1', 2);
    service.toggleStep('rb-1', 1);

    expect(service.getCheckedOrders('rb-1')).toEqual([1, 2]);
    expect(service.isStepChecked('rb-1', 2)).toBeTrue();
    expect(localStorage.getItem(CHECKLIST_KEY)).toContain('"rb-1":[1,2]');

    service.toggleStep('rb-1', 1);
    expect(service.getCheckedOrders('rb-1')).toEqual([2]);

    service.reset('rb-1');
    expect(service.getCheckedOrders('rb-1')).toEqual([]);
  });
});
