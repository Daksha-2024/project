import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DaytransactionsComponent } from './daytransactions.component';

describe('DaytransactionsComponent', () => {
  let component: DaytransactionsComponent;
  let fixture: ComponentFixture<DaytransactionsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DaytransactionsComponent]
    });
    fixture = TestBed.createComponent(DaytransactionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
