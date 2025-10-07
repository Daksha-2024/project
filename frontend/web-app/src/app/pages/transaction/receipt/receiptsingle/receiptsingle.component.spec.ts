import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReceiptsingleComponent } from './receiptsingle.component';

describe('ReceiptsingleComponent', () => {
  let component: ReceiptsingleComponent;
  let fixture: ComponentFixture<ReceiptsingleComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ReceiptsingleComponent]
    });
    fixture = TestBed.createComponent(ReceiptsingleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
