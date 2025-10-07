import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DaybookFilterDialogComponent } from './daybook.filter.dialog.component';

describe('DaybookFilterDialogComponent', () => {
  let component: DaybookFilterDialogComponent;
  let fixture: ComponentFixture<DaybookFilterDialogComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DaybookFilterDialogComponent]
    });
    fixture = TestBed.createComponent(DaybookFilterDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
