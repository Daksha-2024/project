import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VouchernumberComponent } from './vouchernumber.component';

describe('VouchernumberComponent', () => {
  let component: VouchernumberComponent;
  let fixture: ComponentFixture<VouchernumberComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [VouchernumberComponent]
    });
    fixture = TestBed.createComponent(VouchernumberComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
