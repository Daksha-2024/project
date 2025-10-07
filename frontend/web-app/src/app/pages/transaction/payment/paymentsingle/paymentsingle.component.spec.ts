import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentsingleComponent } from './paymentsingle.component';

describe('PaymentsingleComponent', () => {
  let component: PaymentsingleComponent;
  let fixture: ComponentFixture<PaymentsingleComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PaymentsingleComponent]
    });
    fixture = TestBed.createComponent(PaymentsingleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
